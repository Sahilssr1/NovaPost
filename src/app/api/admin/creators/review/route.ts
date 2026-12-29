import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiStaff, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { TIERS } from "@/lib/tiers";
import { tierFields } from "@/lib/admin-templates";
import { mailCreator } from "@/lib/creators";
import { storage } from "@/lib/storage";
import { picturesIn } from "@/lib/design/pictures";

/** Templates sent by creators that wait for a decision, oldest first. */
export const GET = handler(async () => {
  await apiStaff();
  const items = await prisma.template.findMany({
    where: { status: "PENDING_REVIEW" },
    orderBy: { submittedAt: "asc" },
    take: 100,
    select: {
      id: true, title: true, description: true, format: true, kind: true, width: true, height: true, submittedAt: true, updatedAt: true, languageCode: true,
      categoryId: true, festivalId: true, industryId: true,
      tags: { select: { tag: { select: { name: true } } } },
      createdBy: { select: { id: true, email: true, creatorProfile: { select: { displayName: true, status: true } } } },
    },
  });
  return ok({ items: items.map((t) => ({ ...t, tags: t.tags.map((x) => x.tag.name) })) });
});

/** Publish (with a tier) or reject (with a reason) one submission. */
export const POST = handler(async (req: Request) => {
  const staff = await apiStaff();
  const body = await parseBody(
    req,
    z.object({
      templateId: z.string().max(64),
      action: z.enum(["approve", "reject"]),
      tier: z.enum(TIERS).optional(),
      categoryId: z.string().max(64).nullable().optional(),
      festivalId: z.string().max(64).nullable().optional(),
      industryId: z.string().max(64).nullable().optional(),
      note: z.string().trim().max(500).optional(),
    }),
  );
  const t = await prisma.template.findUnique({ where: { id: body.templateId }, select: { id: true, title: true, status: true, tier: true, design: true, createdBy: { select: { email: true, creatorProfile: { select: { displayName: true, status: true } } } } } });
  if (!t) throw new HttpError(404, "Template not found");
  if (t.status !== "PENDING_REVIEW") throw new HttpError(409, "This template has already been reviewed.");
  const email = t.createdBy?.email;

  if (body.action === "reject") {
    if (!body.note) throw new HttpError(400, "Say why, so the creator knows what to change.");
    await prisma.template.update({ where: { id: t.id }, data: { status: "REJECTED", reviewNote: body.note } });
    await logActivity(staff.id, "admin.creator.reject", "template", t.id);
    if (email) await mailCreator(email, `“${t.title}” needs changes`, "Your template wasn't published", [`Template: ${t.title}`, `Reason: ${body.note}`, "You can fix the design and submit it again."]);
    return ok({ status: "REJECTED" });
  }

  if (t.createdBy?.creatorProfile?.status !== "APPROVED") throw new HttpError(409, "This creator's account isn't approved, so the template can't go live.");
  if (!(await Promise.all(picturesIn(t.design).map((k) => storage.exists(k)))).every(Boolean)) throw new HttpError(409, "A picture in this design is missing, so it can't go live. Send it back to the creator.");
  await prisma.template.update({
    where: { id: t.id },
    data: {
      status: "PUBLISHED", publishedAt: new Date(), reviewNote: body.note || null, ...tierFields({ tier: body.tier ?? "ESSENTIALS" }, t.tier),
      ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
      ...(body.festivalId !== undefined ? { festivalId: body.festivalId } : {}),
      ...(body.industryId !== undefined ? { industryId: body.industryId } : {}),
    },
  });
  await logActivity(staff.id, "admin.creator.approve", "template", t.id, { tier: body.tier ?? "ESSENTIALS" });
  if (email) await mailCreator(email, `“${t.title}” is live on Kalavix`, "Your template is live", [`Template: ${t.title}`, "Customers can now find and use it. You earn each time a paying customer downloads it."]);
  return ok({ status: "PUBLISHED" });
});
