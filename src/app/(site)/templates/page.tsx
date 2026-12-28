import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/locale";
import { getFacets } from "@/lib/templates";
import { getCurrentUser } from "@/lib/auth";
import { TemplateLibrary } from "@/components/templates/TemplateLibrary";

export const metadata: Metadata = { title: "Templates", description: "Search ready-to-edit festival posts, business promotions, invitations, stories and reels." };
export const dynamic = "force-dynamic";

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ festival?: string | string[] }> }) {
  const [{ locale, t }, user, { festival }] = await Promise.all([getT(), getCurrentUser(), searchParams]);
  const facets = await getFacets(locale, typeof festival === "string" ? festival : undefined);
  return (
    <div className="pb-10 pt-8">
      <div className="mx-auto mb-8 max-w-[1320px] px-4 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{locale === "hi" ? "अपना टेम्पलेट चुनें" : "Find the perfect template"}</h1>
        <p className="mt-2 text-lg text-muted">{locale === "hi" ? "हर डिज़ाइन पूरी तरह बदला जा सकता है: टेक्स्ट, रंग, फ़ोटो और लेआउट।" : "Every design is fully editable: text, colours, photos and layout."}</p>
      </div>
      <Suspense fallback={<div className="mx-auto h-96 max-w-[1320px] px-6"><div className="skeleton h-14 rounded-2xl" /></div>}>
        <TemplateLibrary facets={facets} loggedIn={!!user} locale={locale} labels={{ use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") }} />
      </Suspense>
    </div>
  );
}
