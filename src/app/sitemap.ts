import { FEATURES } from "@/lib/features";
import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/site-url";
import { FORMATS } from "@/lib/design/formats";
import { pastTwins } from "@/lib/templates";
import { thumbSrc } from "@/lib/thumbs";
import { categoryPath, festivalPath, industryPath } from "@/lib/topics";

// Read from the database on each request (cached by Google, not at build time — the build has no database).
export const dynamic = "force-dynamic";

/** Next writes addresses into the XML as they are, so "&" has to be escaped here. */
const xml = (s: string) => s.replace(/&/g, "&amp;");

/**
 * Every page that should be found in search. `lastModified` is the real time of the newest design on a page and is left
 * out where we don't know it: search engines stop trusting dates that always say "now".
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const twins = new Set(await pastTwins());
  const templates = (
    await prisma.template.findMany({
      where: { status: "PUBLISHED", variantOfId: null },
      orderBy: { updatedAt: "desc" },
      take: 45_000, // a sitemap may hold 50,000 addresses
      select: { id: true, updatedAt: true, thumbnailUrl: true, format: true, languageCode: true, kind: true, festival: { select: { slug: true, active: true } }, category: { select: { slug: true, active: true } }, industry: { select: { slug: true, active: true } } },
    })
  ).filter((t) => !twins.has(t.id));

  // newest change first, so the first time a page is seen carries its date
  const topics = new Map<string, Date>();
  const seen = (path: string, at: Date) => topics.has(path) || topics.set(path, at);
  for (const t of templates) {
    if (t.festival?.active) seen(festivalPath(t.festival.slug), t.updatedAt);
    if (t.industry?.active) seen(industryPath(t.industry.slug), t.updatedAt);
    if (t.category?.active) seen(categoryPath(t.category.slug), t.updatedAt);
    if (FORMATS.some((f) => f.key === t.format)) seen(`/templates?format=${t.format}`, t.updatedAt);
    if (t.languageCode === "hi") seen("/templates?lang=hi", t.updatedAt);
    if (t.kind === "VIDEO") seen("/templates?kind=VIDEO", t.updatedAt);
  }
  const page = (path: string, priority: number, lastModified?: Date, images?: string[]) => ({ url: xml(`${base}${path}`), priority, ...(lastModified && { lastModified }), ...(images && { images }) });
  const newest = templates[0]?.updatedAt;
  return [
    page("/", 1, newest),
    page("/templates", 0.9, newest),
    page("/festivals", 0.9, newest),
    page("/business", 0.8, newest),
    ...(FEATURES.aiDesign ? [page("/ai", 0.6)] : []),
    page("/pricing", 0.7),
    page("/creators", 0.5),
    page("/partners", 0.5),
    page("/help", 0.6),
    page("/about", 0.5),
    page("/contact", 0.4),
    ...[...topics].map(([path, at]) => page(path, 0.8, at)),
    ...templates.map((t) => page(`/templates/${t.id}`, 0.5, t.updatedAt, [xml(new URL(thumbSrc(t), base).href)])),
    ...["/privacy", "/terms", "/cookie-policy", "/disclaimer", "/refund-policy"].map((p) => page(p, 0.2)),
  ];
}
