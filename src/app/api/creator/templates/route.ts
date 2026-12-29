import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { slugify } from "@/lib/validation";
import { getFormat } from "@/lib/design/formats";
import { designDocSchema } from "@/lib/design/types";
import { templatesUsed } from "@/lib/template-price";
import { SHARED_MARK } from "@/lib/design/pictures";
import { logActivity } from "@/lib/activity";
import { submitSchema } from "@/lib/creator-rules";
import { creatorShown, getCreatorConfig, mailTeam } from "@/lib/creators";
import { adoptPictures, copyThumbnail } from "@/lib/creator-files";

const MAX_IN_REVIEW = 20;

async function approvedCreator(userId: string) {
  const p = await prisma.creatorProfile.findUnique({ where: { userId } });
  if (!p || p.status !== "APPROVED") throw new HttpError(403, "Only approved creators can do this.");
  return p;
}

/** The creator's submitted templates with downloads and earnings for each. */
export const GET = handler(async () => {
  const user = await apiUser();
  const p = await approvedCreator(user.id);
  const items = await prisma.template.findMany({
    where: creatorShown(user.id),
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, status: true, tier: true, format: true, width: true, height: true, reviewNote: true, submittedAt: true, publishedAt: true, useCount: true, updatedAt: true },
  });
  const sums = await prisma.creatorEarning.groupBy({ by: ["templateId"], where: { creatorId: p.id, status: { not: "VOID" } }, _sum: { amountPaise: true }, _count: true });
  const by = new Map(sums.map((s) => [s.templateId, s]));
  return ok({ items: items.map((t) => ({ ...t, paidDownloads: by.get(t.id)?._count ?? 0, earnedPaise: by.get(t.id)?._sum.amountPaise ?? 0 })) });
});

/** Sends one of the creator's designs for review. A copy is taken, so later edits to the design don't change it. */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const creator = await approvedCreator(user.id);
  if (!(await getCreatorConfig()).enabled) throw new HttpError(403, "Submissions are paused right now.");
  const body = await parseBody(req, submitSchema);
  const waiting = await prisma.template.count({ where: { createdById: user.id, status: "PENDING_REVIEW" } });
  if (waiting >= MAX_IN_REVIEW) throw new HttpError(429, `You have ${waiting} templates waiting for review. Please wait for those first.`);
  const design = await prisma.design.findFirst({ where: { id: body.designId, userId: user.id, deletedAt: null } });
  if (!design) throw new HttpError(404, "Design not found");
  // A design opened from someone else's template (a Kalavix one or another creator's) is not the creator's own work.
  // Ids that aren't found are copies of someone's shared design (SHARED_MARK) or templates that were deleted.
  const ids = templatesUsed(design);
  if (ids.some((id) => id.startsWith(SHARED_MARK))) throw new HttpError(409, "This is a copy of someone else's shared design, so it can't be submitted. Submit designs you made from a blank page.");
  const used = await prisma.template.findMany({ where: { id: { in: ids } }, select: { createdById: true } });
  if (used.length < ids.length || used.some((t) => t.createdById !== user.id)) throw new HttpError(409, "This design uses a Kalavix template, so it can't be submitted. Submit designs you made from a blank page.");
  const doc = designDocSchema.safeParse(design.data);
  if (!doc.success) throw new HttpError(400, "This design can't be submitted. Open it in the editor, save it, and try again.");
  if (!doc.data.pages.some((p) => p.elements.length > 0)) throw new HttpError(400, "This design is empty.");
  for (const p of doc.data.pages) delete p.templateId; // it becomes a template of its own
  const already = await prisma.template.findFirst({ where: { createdById: user.id, status: { in: ["PENDING_REVIEW", "PUBLISHED"] }, title: body.title }, select: { id: true } });
  if (already) throw new HttpError(409, "You already have a template with this title.");

  let slug = slugify(body.title) || "template";
  if (await prisma.template.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const fmt = getFormat(design.format);
  const has = async (row: Promise<{ id: string } | null>) => (await row)?.id ?? null; // one deleted meanwhile becomes "None"
  const [categoryId, festivalId, industryId] = await Promise.all([
    body.categoryId ? has(prisma.category.findUnique({ where: { id: body.categoryId }, select: { id: true } })) : null,
    body.festivalId ? has(prisma.festival.findUnique({ where: { id: body.festivalId }, select: { id: true } })) : null,
    body.industryId ? has(prisma.industry.findUnique({ where: { id: body.industryId }, select: { id: true } })) : null,
  ]);
  const own = await adoptPictures(doc.data, user.id);
  const t = await prisma.template.create({
    data: {
      slug, title: body.title, description: body.description || null, format: design.format, kind: fmt?.video || doc.data.durationMs ? "VIDEO" : "STATIC",
      width: doc.data.width, height: doc.data.height, design: own.doc as unknown as Prisma.InputJsonValue, schemaVersion: doc.data.schemaVersion,
      status: "PENDING_REVIEW", submittedAt: new Date(), tier: "ESSENTIALS", isPremium: false,
      categoryId, festivalId, industryId, thumbnailUrl: await copyThumbnail(design.thumbnailUrl),
      languageCode: (await prisma.language.findUnique({ where: { code: body.languageCode } })) ? body.languageCode : "en",
      createdById: user.id,
      tags: { create: [...new Set(body.tags)].map((name) => ({ tag: { connectOrCreate: { where: { name }, create: { name } } } })) },
    },
    select: { id: true, title: true, status: true },
  });
  // one email when the first design starts waiting, not one for each design
  if (waiting === 0) await mailTeam("Creator designs to review", "A creator sent a design for review", [`${creator.displayName} sent “${t.title}”.`], "Admin → Creator review");
  await logActivity(user.id, "creator.submit", "template", t.id, { title: t.title });
  return ok({ template: t });
});
