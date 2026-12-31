import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/locale";
import { getFacets, searchTemplates, templateQuerySchema } from "@/lib/templates";
import { getCurrentUser } from "@/lib/auth";
import { getFormat } from "@/lib/design/formats";
import { pageMeta } from "@/lib/seo";
import { categoryPath, festivalPath, industryPath } from "@/lib/topics";
import { TemplateLibrary } from "@/components/templates/TemplateLibrary";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The filters in the address that change what is shown. */
const filtersOf = (sp: Awaited<Props["searchParams"]>) =>
  Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1] && ["q", "category", "industry", "festival", "lang", "format", "kind", "price", "tier", "sort", "favorites"].includes(e[0]));

/** A list that is worth its own search result ("Instagram Post templates"): its heading and address. */
function listOf(filters: [string, string][]): { name: string; nameHi: string; path: string } | null {
  if (filters.length !== 1) return null;
  const [key, value] = filters[0];
  const format = key === "format" ? getFormat(value) : undefined;
  if (format) return { name: `${format.name} templates`, nameHi: `${format.nameHi} टेम्पलेट`, path: `/templates?format=${format.key}` };
  if (key === "lang" && value === "hi") return { name: "Hindi templates", nameHi: "हिंदी टेम्पलेट", path: "/templates?lang=hi" };
  if (key === "kind" && value === "VIDEO") return { name: "Video and reel templates", nameHi: "वीडियो और रील टेम्पलेट", path: "/templates?kind=VIDEO" };
  return null;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = filtersOf(await searchParams);
  const list = listOf(filters);
  if (list) return pageMeta({ title: `${list.name}: edit online`, description: `${list.name} for festivals, shop offers and daily wishes. Change the text and photo, add your logo and number, and download in minutes.`, path: list.path });
  const [key, value] = filters.length === 1 && /^[\w-]{1,80}$/.test(filters[0][1]) ? filters[0] : ["", ""];
  // one festival, business or category has a page of its own: that one is the official address
  const own = key === "festival" ? festivalPath(value) : key === "industry" ? industryPath(value) : key === "category" ? categoryPath(value) : null;
  return pageMeta({
    title: "Templates: festival posts, offers, invites & reels",
    description: "Search ready-to-edit templates for festivals, business offers, invitations, WhatsApp status and reels, in Hindi and English.",
    path: own ?? "/templates",
    index: !filters.length || !!own, // searches and mixed filters are endless, so they stay out of search results
  });
}

export default async function TemplatesPage({ searchParams }: Props) {
  const [{ locale, t }, user, sp] = await Promise.all([getT(), getCurrentUser(), searchParams]);
  const filters = filtersOf(sp);
  const query = templateQuerySchema.safeParse(Object.fromEntries(filters));
  const [facets, first] = await Promise.all([
    getFacets(locale, typeof sp.festival === "string" ? sp.festival : undefined),
    query.success ? searchTemplates(query.data, user?.id) : null,
  ]);
  const list = listOf(filters);
  const hi = locale === "hi";
  return (
    <div className="pb-10 pt-8">
      <div className="mx-auto mb-8 max-w-[1320px] px-4 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{list ? (hi ? list.nameHi : list.name) : hi ? "अपना टेम्पलेट चुनें" : "Find the perfect template"}</h1>
        <p className="mt-2 text-lg text-muted">{hi ? "हर डिज़ाइन पूरी तरह बदला जा सकता है: टेक्स्ट, रंग, फ़ोटो और लेआउट।" : "Every design is fully editable: text, colours, photos and layout."}</p>
      </div>
      <Suspense fallback={<div className="mx-auto h-96 max-w-[1320px] px-6"><div className="skeleton h-14 rounded-2xl" /></div>}>
        <TemplateLibrary initial={first && { total: first.total, page: first.page, pages: first.pages, items: first.items }} facets={facets} loggedIn={!!user} locale={locale} labels={{ use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") }} />
      </Suspense>
    </div>
  );
}
