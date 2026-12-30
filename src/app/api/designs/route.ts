import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { createDesign, getOwnedDesign } from "@/lib/designs";
import { designDocSchema, type DesignDoc } from "@/lib/design/types";
import { blankDesign } from "@/lib/design/generator";
import { getFormat } from "@/lib/design/formats";
import { logActivity } from "@/lib/activity";

export const GET = handler(async (req: Request) => {
  const user = await apiUser();
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim().slice(0, 80);
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const take = Math.min(60, Number(sp.get("pageSize")) || 24);
  const where = { userId: user.id, deletedAt: null, ...(q ? { title: { contains: q } } : {}), ...(sp.get("brandTemplates") === "1" ? { brandTemplate: true } : {}) };
  const [total, items] = await Promise.all([
    prisma.design.count({ where }),
    prisma.design.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * take, take, select: { id: true, title: true, format: true, width: true, height: true, thumbnailUrl: true, updatedAt: true, createdAt: true, templateId: true, brandTemplate: true } }),
  ]);
  return ok({ total, page, pages: Math.max(1, Math.ceil(total / take)), items });
});

const createSchema = z.union([
  // must come first: the "blank size" shape below also accepts this body and would drop `data` (a blank copy)
  // `sourceId`: the design this is a copy of (the copy keeps its template, so it costs the same to download)
  z.object({ data: designDocSchema, title: z.string().min(1).max(120), format: z.string().max(40), sourceId: z.string().max(64).optional() }),
  z.object({ templateId: z.string().min(1).max(64), title: z.string().max(120).optional() }),
  z.object({ format: z.string().max(40), width: z.number().int().min(16).max(8000).optional(), height: z.number().int().min(16).max(8000).optional(), title: z.string().max(120).optional() }),
]);

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, createSchema);
  let design;
  if ("templateId" in body) {
    const t = await prisma.template.findFirst({ where: { OR: [{ id: body.templateId }, { slug: body.templateId }], status: "PUBLISHED" } });
    if (!t) throw new HttpError(404, "Template not found");
    design = await createDesign(user.id, { title: body.title ?? t.title, format: t.format, data: designDocSchema.parse(t.design), templateId: t.id });
    await prisma.template.update({ where: { id: t.id }, data: { useCount: { increment: 1 } } });
  } else if ("data" in body) {
    const source = body.sourceId ? await getOwnedDesign(user.id, body.sourceId) : null;
    design = await createDesign(user.id, { title: body.title, format: body.format, data: body.data, templateId: source?.templateId ?? undefined });
  } else {
    const fmt = getFormat(body.format);
    const width = body.width ?? fmt?.width;
    const height = body.height ?? fmt?.height;
    if (!width || !height) throw new HttpError(422, "Choose a format or enter custom dimensions.");
    const data: DesignDoc = blankDesign(width, height, !!fmt?.video);
    design = await createDesign(user.id, { title: body.title ?? `Untitled ${fmt?.name ?? "design"}`, format: fmt?.key ?? "custom", data });
  }
  await logActivity(user.id, "design.create", "design", design.id, { templateId: design.templateId });
  return ok({ design: { id: design.id } }, { status: 201 });
});
