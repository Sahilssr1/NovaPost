import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./db";
import { formatIndia, indiaToday } from "./india-time";
import { TIERS } from "./tiers";

export const templateQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(60).optional(),
  industry: z.string().max(60).optional(),
  festival: z.string().max(80).optional(),
  lang: z.string().max(8).optional(),
  format: z.string().max(40).optional(),
  kind: z.enum(["STATIC", "VIDEO"]).optional(),
  price: z.enum(["free", "premium"]).optional(), // older links: free = Essentials, premium = any paid tier
  tier: z.enum(TIERS).optional(),
  sort: z.enum(["trending", "newest", "popular"]).default("trending"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
  favorites: z.enum(["1"]).optional(),
  ratio: z.coerce.number().positive().optional(), // width ÷ height: only templates of this shape
});
export type TemplateQuery = z.infer<typeof templateQuerySchema>;

export const templateCardSelect = {
  id: true,
  slug: true,
  title: true,
  format: true,
  kind: true,
  width: true,
  height: true,
  isPremium: true,
  tier: true,
  isTrending: true,
  thumbnailUrl: true,
  updatedAt: true,
  languageCode: true,
  category: { select: { slug: true, name: true, nameHi: true } },
  industry: { select: { slug: true, name: true } },
  festival: { select: { slug: true, name: true } },
} satisfies Prisma.TemplateSelect;

export type TemplateCardData = Prisma.TemplateGetPayload<{ select: typeof templateCardSelect }> & { favorite?: boolean };

/** Sizes of the published templates that have this shape (width ÷ height), as a filter for a search. */
async function shapeFilter(ratio: number): Promise<Prisma.TemplateWhereInput> {
  const sizes = await prisma.template.groupBy({ by: ["width", "height"], where: { status: "PUBLISHED" } });
  const same = sizes.filter((s) => Math.abs(s.width / s.height - ratio) < 0.02);
  // Prisma ignores an empty OR (that would show every template), so "none of this shape" is said another way
  return same.length ? { OR: same.map((s) => ({ width: s.width, height: s.height })) } : { id: { in: [] } };
}

/**
 * Yearly festivals have a copy of the same design for each year. Once a festival is over, its copy is hidden when
 * the same design (title and size) exists for a coming one, so search never shows a design twice.
 */
export async function pastTwins(): Promise<string[]> {
  const today = indiaToday();
  const pick = { id: true, title: true, format: true } as const;
  const past = await prisma.template.findMany({ where: { status: "PUBLISHED", festival: { is: { date: { lt: today } } } }, select: pick });
  if (!past.length) return [];
  const coming = await prisma.template.findMany({ where: { status: "PUBLISHED", festival: { is: { date: { gte: today } } }, title: { in: [...new Set(past.map((t) => t.title))] } }, select: pick });
  const have = new Set(coming.map((t) => `${t.format}|${t.title}`));
  return past.filter((t) => have.has(`${t.format}|${t.title}`)).map((t) => t.id);
}

export async function searchTemplates(query: TemplateQuery, userId?: string | null) {
  const where: Prisma.TemplateWhereInput = { status: "PUBLISHED" };
  const and: Prisma.TemplateWhereInput[] = [];
  const twins = await pastTwins();
  if (twins.length) and.push({ id: { notIn: twins } });
  if (query.q) {
    const terms = query.q.split(/\s+/).filter(Boolean).slice(0, 5);
    for (const term of terms) {
      and.push({
        OR: [
          { title: { contains: term } },
          { description: { contains: term } },
          { tags: { some: { tag: { name: { contains: term.toLowerCase() } } } } },
          { festival: { name: { contains: term } } },
          { festival: { nameHi: { contains: term } } },
          { industry: { name: { contains: term } } },
          { category: { name: { contains: term } } },
        ],
      });
    }
  }
  if (query.category) and.push({ category: { slug: query.category } });
  if (query.industry) and.push({ industry: { slug: query.industry } });
  if (query.festival) {
    // "Christmas 2027" also shows the designs made for Christmas 2026: same festival, another year
    const f = await prisma.festival.findUnique({ where: { slug: query.festival }, select: { name: true } });
    and.push({ festival: f ? { name: f.name } : { slug: query.festival } });
  }
  if (query.lang) and.push({ languageCode: query.lang });
  if (query.format) and.push({ format: query.format });
  if (query.kind) and.push({ kind: query.kind });
  if (query.tier) and.push({ tier: query.tier });
  else if (query.price) and.push(query.price === "free" ? { tier: "ESSENTIALS" } : { tier: { not: "ESSENTIALS" } });
  if (query.ratio) and.push(await shapeFilter(query.ratio));
  if (query.favorites && userId) and.push({ favorites: { some: { userId } } });
  if (and.length) where.AND = and;

  // id last: templates with equal numbers keep one fixed order, so none is repeated or skipped between pages
  const orderBy: Prisma.TemplateOrderByWithRelationInput[] = [
    ...(query.sort === "newest"
      ? [{ publishedAt: "desc" } as const, { createdAt: "desc" } as const]
      : query.sort === "popular"
        ? [{ useCount: "desc" } as const, { popularity: "desc" } as const]
        : [{ isTrending: "desc" } as const, { popularity: "desc" } as const]),
    { id: "asc" },
  ];

  const skip = (query.page - 1) * query.pageSize;
  const list = (w: Prisma.TemplateWhereInput, from: number, take: number) => prisma.template.findMany({ where: w, orderBy, skip: from, take, select: templateCardSelect });
  const total = await prisma.template.count({ where });
  let items: TemplateCardData[];
  if (query.sort === "trending" && !query.q && !query.festival) {
    // browsing: everyday designs and festivals of the next weeks first, festivals that are far away or over last
    const today = indiaToday();
    const now: Prisma.TemplateWhereInput = { OR: [{ festivalId: null }, { festival: { is: { date: { gte: today, lte: new Date(today.getTime() + 45 * 86_400_000) } } } }] };
    const first = { AND: [where, now] }, rest = { AND: [where, { NOT: now }] };
    const inSeason = await prisma.template.count({ where: first });
    items = skip < inSeason ? await list(first, skip, query.pageSize) : [];
    if (items.length < query.pageSize) items = [...items, ...(await list(rest, Math.max(0, skip - inSeason), query.pageSize - items.length))];
  } else items = await list(where, skip, query.pageSize);

  let favSet = new Set<string>();
  if (userId && items.length) {
    const favs = await prisma.favorite.findMany({ where: { userId, templateId: { in: items.map((i) => i.id) } }, select: { templateId: true } });
    favSet = new Set(favs.map((f) => f.templateId));
  }
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    pages: Math.max(1, Math.ceil(total / query.pageSize)),
    items: items.map((i) => ({ ...i, favorite: favSet.has(i.id) })) as TemplateCardData[],
  };
}

export async function upcomingFestivals(limit = 12) {
  const today = indiaToday();
  return prisma.festival.findMany({
    where: { active: true, date: { gte: today } },
    orderBy: { date: "asc" },
    take: limit,
    include: { _count: { select: { templates: { where: { status: "PUBLISHED" } } } } },
  });
}

/** Filter lists. Festivals that are over are left out, except `keepFestival`: the one an older link or bookmark asks for. */
export async function getFacets(locale: "en" | "hi" = "en", keepFestival?: string) {
  const { FORMATS } = await import("./design/formats");
  const today = indiaToday();
  const [categories, industries, festivals, languages] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.industry.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.festival.findMany({
      where: { active: true, templates: { some: { status: "PUBLISHED" } }, OR: [{ date: { gte: today } }, { endDate: { gte: today } }, ...(keepFestival ? [{ slug: keepFestival }] : [])] },
      orderBy: { date: "asc" },
    }),
    prisma.language.findMany({ where: { active: true } }),
  ]);
  const hi = locale === "hi";
  return {
    categories: categories.map((c) => ({ value: c.slug, label: hi && c.nameHi ? c.nameHi : c.name })),
    industries: industries.map((c) => ({ value: c.slug, label: hi && c.nameHi ? c.nameHi : c.name })),
    festivals: festivals.map((c) => ({ value: c.slug, label: `${hi && c.nameHi ? c.nameHi : c.name} · ${formatIndia(c.date, { day: "numeric", month: "short", year: "2-digit" })}` })),
    languages: languages.map((l) => ({ value: l.code, label: `${l.nativeName} (${l.name})` })),
    formats: FORMATS.map((f) => ({ value: f.key, label: hi ? f.nameHi : f.name })),
  };
}

export async function templatesFor(where: Prisma.TemplateWhereInput, take: number, orderBy: Prisma.TemplateOrderByWithRelationInput[] = [{ isTrending: "desc" }, { popularity: "desc" }]) {
  return prisma.template.findMany({ where: { status: "PUBLISHED", ...where }, orderBy, take, select: templateCardSelect });
}
