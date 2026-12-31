import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { indiaToday } from "./india-time";

/**
 * Pages for one festival, business or category (/festivals/diwali, /business/restaurants, /templates/category/offers).
 * Festivals are stored once per year ("diwali-2027"); their page has no year, so its address never changes and
 * always shows the next date.
 */
export const festivalKey = (slug: string) => slug.replace(/-\d{4}$/, "");
export const festivalPath = (slug: string) => `/festivals/${festivalKey(slug)}`;
export const industryPath = (slug: string) => `/business/${slug}`;
export const categoryPath = (slug: string) => `/templates/category/${slug}`;

export const findFestival = cache(async (key: string) => {
  const rows = (await prisma.festival.findMany({ where: { active: true, slug: { startsWith: key } }, orderBy: { date: "asc" } })).filter((f) => festivalKey(f.slug) === key);
  const today = indiaToday();
  return rows.find((f) => (f.endDate ?? f.date) >= today) ?? rows.at(-1) ?? null;
});
export const findIndustry = cache((slug: string) => prisma.industry.findFirst({ where: { slug, active: true } }));
export const findCategory = cache((slug: string) => prisma.category.findFirst({ where: { slug, active: true } }));
