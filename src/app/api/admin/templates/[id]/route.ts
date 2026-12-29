import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, apiStaff, handler, ok, parseBody, parsePatch } from "@/lib/http";
import { templateMetaSchema, tierFields } from "@/lib/admin-templates";
import { designDocSchema } from "@/lib/design/types";
import { logActivity } from "@/lib/activity";
import { storage } from "@/lib/storage";
import { creatorTemplateSelect, publishBlock } from "@/lib/creators";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  await apiStaff();
  const t = await prisma.template.findUnique({ where: { id: (await params).id }, include: { tags: { include: { tag: true } }, assets: { include: { asset: { include: { license: true } } } } } });
  if (!t) throw new HttpError(404, "Template not found");
  return ok({ template: { ...t, tags: t.tags.map((x) => x.tag.name) } });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiStaff();
  const id = (await params).id;
  const body = await parsePatch(req, templateMetaSchema.extend({ design: designDocSchema.optional() }));
  const existing = await prisma.template.findUnique({ where: { id }, include: { createdBy: creatorTemplateSelect.createdBy } });
  if (!existing) throw new HttpError(404, "Template not found");
  const { tags, design, tier, isPremium, ...meta } = body;
  // creators' designs go live (or back) only through Creator review
  const block = publishBlock(existing);
  if (block && meta.status === "PUBLISHED") throw new HttpError(409, `This design can't go live here: ${block}.`);
  if (existing.status === "PENDING_REVIEW" || existing.status === "REJECTED") delete meta.status;
  const data: Prisma.TemplateUncheckedUpdateInput = { ...meta, ...tierFields({ tier, isPremium }, existing.tier) };
  if (meta.status === "PUBLISHED" && !existing.publishedAt) data.publishedAt = new Date();
  if (design) Object.assign(data, { design: design as unknown as Prisma.InputJsonValue, width: design.width, height: design.height, schemaVersion: design.schemaVersion });
  if (tags) {
    await prisma.templateTag.deleteMany({ where: { templateId: id } });
    data.tags = { create: tags.map((name) => ({ tag: { connectOrCreate: { where: { name }, create: { name } } } })) } as never;
  }
  const t = await prisma.template.update({ where: { id }, data });
  await logActivity(user.id, design ? "template.design.update" : "template.update", "template", id, meta.status ? { status: meta.status } : undefined);
  return ok({ template: { id: t.id, status: t.status, updatedAt: t.updatedAt } });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiAdmin();
  const id = (await params).id;
  const t = await prisma.template.findUnique({ where: { id } });
  if (!t) throw new HttpError(404, "Template not found");
  await prisma.template.delete({ where: { id } });
  if (t.thumbnailUrl?.startsWith("/uploads/")) await storage.remove(t.thumbnailUrl.replace("/uploads/", ""));
  await logActivity(user.id, "template.delete", "template", id, { title: t.title });
  return ok({ ok: true });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  // duplicate
  const user = await apiStaff();
  const id = (await params).id;
  await parseBody(req, z.object({ action: z.literal("duplicate") }));
  const t = await prisma.template.findUnique({ where: { id }, include: { tags: true } });
  if (!t) throw new HttpError(404, "Template not found");
  const copy = await prisma.template.create({
    data: {
      slug: `${t.slug}-copy-${Date.now().toString(36)}`, title: `${t.title} (copy)`, description: t.description, format: t.format, kind: t.kind, width: t.width, height: t.height,
      design: t.design as Prisma.InputJsonValue, schemaVersion: t.schemaVersion, isPremium: t.isPremium, tier: t.tier, status: "DRAFT", categoryId: t.categoryId, industryId: t.industryId,
      festivalId: t.festivalId, languageCode: t.languageCode, licenseId: t.licenseId, createdById: user.id, tags: { create: t.tags.map((x) => ({ tagId: x.tagId })) },
    },
  });
  return ok({ template: { id: copy.id } }, { status: 201 });
});
