import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { slugify } from "@/lib/validation";
import { getFormat } from "@/lib/design/formats";
import { designDocSchema } from "@/lib/design/types";
import { templatesUsed } from "@/lib/template-price";
import { logActivity } from "@/lib/activity";
import { submitSchema } from "@/lib/creator-rules";
import { getCreatorConfig } from "@/lib/creators";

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
    where: { createdById: user.id, status: { in: ["PENDING_REVIEW", "REJECTED", "PUBLISHED", "ARCHIVED"] } },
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
  await approvedCreator(user.id);
  if (!(await getCreatorConfig()).enabled) throw new HttpError(403, "Submissions are paused right now.");
  const body = await parseBody(req, submitSchema);
  const waiting = await prisma.template.count({ where: { createdById: user.id, status: "PENDING_REVIEW" } });
  if (waiting >= MAX_IN_REVIEW) throw new HttpError(429, `You have ${waiting} templates waiting for review. Please wait for those first.`);
  const design = await prisma.design.findFirst({ where: { id: body.designId, userId: user.id, deletedAt: null } });
  if (!design) throw new HttpError(404, "Design not found");
  // A design opened from someone else's template (a Kalavix one or another creator's) is not the creator's own work.
  const used = await prisma.template.findMany({ where: { id: { in: templatesUsed(design) } }, select: { createdById: true } });
  if (used.some((t) => t.createdById !== user.id)) throw new HttpError(409, "This design uses a Kalavix template, so it can't be submitted. Submit designs you made from a blank page.");
  const doc = designDocSchema.safeParse(design.data);
  if (!doc.success) throw new HttpError(400, "This design can't be submitted. Open it in the editor, save it, and try again.");
  if (!doc.data.pages.some((p) => p.elements.length > 0)) throw new HttpError(400, "This design is empty.");
  for (const p of doc.data.pages) delete p.templateId; // it becomes a template of its own
  const already = await prisma.template.findFirst({ where: { createdById: user.id, status: { in: ["PENDING_REVIEW", "PUBLISHED"] }, title: body.title }, select: { id: true } });
  if (already) throw new HttpError(409, "You already have a template with this title.");

  let slug = slugify(body.title) || "template";
  if (await prisma.template.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const fmt = getFormat(design.format);
  const t = await prisma.template.create({
    data: {
      slug, title: body.title, description: body.description || null, format: design.format, kind: fmt?.video || doc.data.durationMs ? "VIDEO" : "STATIC",
      width: doc.data.width, height: doc.data.height, design: doc.data as unknown as Prisma.InputJsonValue, schemaVersion: doc.data.schemaVersion,
      status: "PENDING_REVIEW", submittedAt: new Date(), tier: "ESSENTIALS", isPremium: false,
      categoryId: body.categoryId || null, festivalId: body.festivalId || null, industryId: body.industryId || null,
      languageCode: (await prisma.language.findUnique({ where: { code: body.languageCode } })) ? body.languageCode : "en",
      createdById: user.id,
      tags: { create: [...new Set(body.tags)].map((name) => ({ tag: { connectOrCreate: { where: { name }, create: { name } } } })) },
    },
    select: { id: true, title: true, status: true },
  });
  await logActivity(user.id, "creator.submit", "template", t.id, { title: t.title });
  return ok({ template: t });
});
