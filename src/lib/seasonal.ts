import "server-only";
import { prisma } from "./db";
import { indiaToday } from "./india-time";
import { templatesFor, type TemplateCardData } from "./templates";

const DAY = 86_400_000;
const unique = <T extends { title: string }>(list: T[]) => {
  const seen = new Set<string>();
  return list.filter((t) => !seen.has(t.title.toLowerCase()) && seen.add(t.title.toLowerCase()));
};

/** Imported designs often have no festival set, only the name in the title ("Diwali Sale 03"). This finds the off-season ones. */
async function offSeasonTitle(days: number) {
  const today = indiaToday();
  const end = new Date(today.getTime() + days * DAY);
  const all = await prisma.festival.findMany({ select: { name: true, nameHi: true, date: true } });
  const now = new Set(all.filter((f) => f.date >= today && f.date <= end).map((f) => f.name));
  const names = [...new Set(all.filter((f) => !now.has(f.name)).flatMap((f) => [f.name, f.nameHi ?? ""]))].filter((n) => n.length > 2).map((n) => n.toLowerCase());
  return (t: { title: string }) => {
    const title = ` ${t.title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}']+/gu, " ")} `;
    return names.some((n) => title.includes(` ${n} `));
  };
}

/** Festivals in the next `days` days that have designs, soonest first. */
export async function comingFestivals(days = 35) {
  const today = indiaToday();
  return prisma.festival.findMany({
    where: { active: true, date: { gte: today, lte: new Date(today.getTime() + days * DAY) }, templates: { some: { status: "PUBLISHED" } } },
    orderBy: { date: "asc" },
    select: { id: true, name: true, nameHi: true, slug: true, date: true, _count: { select: { templates: { where: { status: "PUBLISHED" } } } } },
  });
}

/** Trending: designs for the coming festivals (soonest first, a few of each), then trending everyday designs. Never an off-season festival. */
export async function trendingNow(take: number): Promise<TemplateCardData[]> {
  const [fests, plain, off] = await Promise.all([comingFestivals(), templatesFor({ festivalId: null, kind: "STATIC" }, take * 6), offSeasonTitle(35)]);
  const everyday = plain.filter((t) => !off(t));
  const lists = await Promise.all(fests.slice(0, 8).map((f) => templatesFor({ festivalId: f.id, kind: "STATIC" }, 4)));
  const mixed = [0, 1, 2, 3].flatMap((i) => lists.flatMap((l) => l[i] ?? []));
  const season = unique(mixed);
  const lead = season.slice(0, Math.ceil(take * 0.7));
  return unique([...lead, ...everyday.slice(0, take), ...season, ...everyday]).slice(0, take);
}

/** Just added: the newest designs that can be used now (no festival that is over or more than two months away). */
export async function newestNow(take: number): Promise<TemplateCardData[]> {
  const today = indiaToday();
  const list = await templatesFor(
    { kind: "STATIC", OR: [{ festivalId: null }, { festival: { is: { date: { gte: today, lte: new Date(today.getTime() + 60 * DAY) } } } }] },
    take * 20,
    [{ publishedAt: "desc" }, { id: "asc" }],
  );
  const off = await offSeasonTitle(60);
  return unique(list.filter((t) => t.festival || !off(t))).slice(0, take);
}

/** The festival to name in the hero and search box: the one with most designs in the next three weeks, else the next one. */
export async function seasonName(locale: "en" | "hi"): Promise<string | null> {
  const near = await comingFestivals(21);
  const f = [...near].sort((a, b) => b._count.templates - a._count.templates)[0] ?? (await comingFestivals(120))[0];
  return f ? (locale === "hi" && f.nameHi ? f.nameHi : f.name) : null;
}

/** "Search {festival} posts…" with the current festival filled in. */
export async function searchHint(text: string, locale: "en" | "hi") {
  return text.replace("{festival}", (await seasonName(locale)) ?? (locale === "hi" ? "त्योहार" : "festival"));
}
