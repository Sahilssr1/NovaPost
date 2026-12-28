import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError, apiStaff, handler, ok, parseBody } from "@/lib/http";
import { templateCreateSchema, tierFields } from "@/lib/admin-templates";
import { isTier } from "@/lib/tiers";
import { blankDesign, generateDesign, PALETTES, type LayoutKey } from "@/lib/design/generator";
import { getFormat } from "@/lib/design/formats";
import type { MotifKey } from "@/lib/design/motifs";
import { slugify } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export const GET = handler(async (req: Request) => {
  await apiStaff();
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim().slice(0, 80);
  const status = sp.get("status") || undefined;
  const tier = sp.get("tier");
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const size = Math.min(100, Math.max(1, Number(sp.get("size")) || 30));
  const where: Prisma.TemplateWhereInput = { ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }] } : {}), ...(status ? { status } : {}), ...(isTier(tier) ? { tier } : {}) };
  const [total, items] = await Promise.all([
    prisma.template.count({ where }),
    prisma.template.findMany({
      where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * size, take: size,
      select: { id: true, slug: true, title: true, format: true, kind: true, status: true, isPremium: true, tier: true, isFeatured: true, isTrending: true, useCount: true, thumbnailUrl: true, updatedAt: true, width: true, height: true, variantOfId: true,
        category: { select: { name: true } }, festival: { select: { name: true } }, industry: { select: { name: true } }, languageCode: true },
    }),
  ]);
  return ok({ total, page, pages: Math.max(1, Math.ceil(total / size)), items });
});

export const POST = handler(async (req: Request) => {
  const user = await apiStaff();
  const body = await parseBody(req, templateCreateSchema);
  const fmt = getFormat(body.format);
  let design = body.design;
  if (!design && body.recipe) {
    if (!fmt) throw new HttpError(422, "Choose a known format to generate from a recipe.");
    const r = body.recipe;
    design = generateDesign({
      width: fmt.width, height: fmt.height, layout: r.layout as LayoutKey, palette: PALETTES[r.palette], animated: body.kind === "VIDEO",
      content: { headline: r.headline, kicker: r.kicker, sub: r.sub, cta: r.cta, badge: r.badge, motif: r.motif as MotifKey | undefined, icon: r.icon, hindi: r.hindi },
    });
  }
  if (!design) {
    if (!fmt) throw new HttpError(422, "Provide design JSON or choose a known format.");
    design = blankDesign(fmt.width, fmt.height, body.kind === "VIDEO");
  }
  const license = body.licenseId ?? (await prisma.license.findUnique({ where: { code: "KALAVIX-ORIGINAL" } }))?.id;
  let slug = slugify(body.slug || body.title) || "template";
  if (await prisma.template.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const t = await prisma.template.create({
    data: {
      slug, title: body.title, description: body.description, format: body.format, kind: body.kind, width: design.width, height: design.height,
      design: design as unknown as Prisma.InputJsonValue, schemaVersion: design.schemaVersion, ...tierFields({ tier: body.tier, isPremium: body.isPremium }), isFeatured: body.isFeatured, isTrending: body.isTrending,
      status: body.status, publishedAt: body.status === "PUBLISHED" ? new Date() : null, categoryId: body.categoryId || null, industryId: body.industryId || null,
      festivalId: body.festivalId || null, languageCode: body.languageCode, licenseId: license, createdById: user.id, thumbnailUrl: body.thumbnailUrl || null,
      tags: { create: body.tags.map((name) => ({ tag: { connectOrCreate: { where: { name }, create: { name } } } })) },
    },
  });
  await logActivity(user.id, "template.create", "template", t.id);
  return ok({ template: { id: t.id, slug: t.slug } }, { status: 201 });
});
