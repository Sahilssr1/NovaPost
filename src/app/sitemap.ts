import { FEATURES } from "@/lib/features";
import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/site-url";

// Read from the database on each request (cached by Google, not at build time — the build has no database).
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const now = new Date();
  const [festivals, categories, industries] = await Promise.all([
    prisma.festival.findMany({ where: { active: true, templates: { some: { status: "PUBLISHED" } } }, select: { slug: true } }),
    prisma.category.findMany({ where: { active: true, templates: { some: { status: "PUBLISHED" } } }, select: { slug: true } }),
    prisma.industry.findMany({ where: { active: true, templates: { some: { status: "PUBLISHED" } } }, select: { slug: true } }),
  ]);
  const page = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"], lastModified = now) => ({ url: `${base}${path}`, lastModified, changeFrequency, priority });
  return [
    page("/", 1, "daily"),
    page("/templates", 0.9, "daily"),
    page("/festivals", 0.9, "daily"),
    page("/business", 0.8, "weekly"),
    ...(FEATURES.aiDesign ? [page("/ai", 0.6, "monthly")] : []),
    page("/pricing", 0.6, "monthly"),
    page("/creators", 0.5, "monthly"),
    page("/about", 0.4, "monthly"),
    page("/help", 0.5, "monthly"),
    ...festivals.map((f) => page(`/templates?festival=${f.slug}`, 0.7, "weekly")),
    ...categories.map((c) => page(`/templates?category=${c.slug}`, 0.7, "weekly")),
    ...industries.map((i) => page(`/templates?industry=${i.slug}`, 0.7, "weekly")),
    page("/privacy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
    page("/refund-policy", 0.2, "yearly"),
    page("/contact", 0.3, "yearly"),
  ];
}
