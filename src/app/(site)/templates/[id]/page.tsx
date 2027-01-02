import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowRight, Check } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { getCreditConfig, tierCost } from "@/lib/credits";
import { getFormat } from "@/lib/design/formats";
import { templateCardSelect, templatesFor } from "@/lib/templates";
import { pageMeta, templateSchema } from "@/lib/seo";
import { categoryPath, festivalPath, industryPath } from "@/lib/topics";
import { Breadcrumbs, JsonLd } from "@/components/seo/JsonLd";
import { TIER_INFO, asTier } from "@/lib/tiers";
import { thumbSrc } from "@/lib/thumbs";
import { SectionHead, TemplateRow } from "@/components/marketing/Sections";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

const find = cache((id: string) => prisma.template.findFirst({ where: { id, status: "PUBLISHED" }, select: { ...templateCardSelect, description: true, publishedAt: true, variantOfId: true, festivalId: true, industryId: true, categoryId: true, submittedAt: true, createdBy: { select: { status: true, creatorProfile: { select: { displayName: true } } } } } }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await find((await params).id);
  if (!t) return { title: "Template not found", robots: { index: false } };
  return pageMeta({
    title: `${t.title}: ${t.kind === "VIDEO" ? "video" : (getFormat(t.format)?.name ?? "design")} template`,
    description: about(t),
    path: `/templates/${t.variantOfId ?? t.id}`, // colour and size versions point to the design they come from
    image: { url: thumbSrc(t), width: t.width, height: t.height, alt: t.title },
  });
}

/** What the design is, in a sentence or two. */
function about(t: NonNullable<Awaited<ReturnType<typeof find>>>) {
  const what = getFormat(t.format)?.name ?? "Design";
  const own = t.description?.trim().replace(/([^.!?।])$/, "$1.") ?? `${t.title}.`;
  return `${own} ${what}, ${t.width} × ${t.height} px${t.languageCode === "hi" ? ", in Hindi" : ""}. Edit the text and photo online, add your logo and number, and download it.`;
}

/** One template before logging in: the design, its size and what a download costs. */
export default async function TemplatePreviewPage({ params }: Props) {
  const t = await find((await params).id);
  if (!t) notFound();
  const [user, { locale, t: tr }, prices] = await Promise.all([getCurrentUser(), getT(), getCreditConfig()]);
  const hi = locale === "hi";
  const tier = asTier(t.tier, t.isPremium);
  const video = t.kind === "VIDEO";
  const base = tierCost(prices, tier);
  const cost = video ? Math.max(base, prices.video) : base;
  const credits = (n: number) => (hi ? `${n} क्रेडिट` : `${n} credit${n === 1 ? "" : "s"}`);
  const more = (await templatesFor({ id: { not: t.id }, ...(t.festivalId ? { festivalId: t.festivalId } : t.industryId ? { industryId: t.industryId } : { categoryId: t.categoryId }) }, 5));
  const start = `/create?template=${t.id}`;
  const fmt = getFormat(t.format);
  // designs sent in by a creator carry their name (not after they deleted their account)
  const creator = t.submittedAt && t.createdBy?.status !== "DELETED" ? t.createdBy?.creatorProfile?.displayName : null;
  const topic = t.festival ? { name: t.festival.name, path: festivalPath(t.festival.slug) } : t.industry ? { name: t.industry.name, path: industryPath(t.industry.slug) } : t.category ? { name: hi && t.category.nameHi ? t.category.nameHi : t.category.name, path: categoryPath(t.category.slug) } : null;
  const parent = [{ name: hi ? "टेम्पलेट" : "Templates", path: "/templates" }, ...(topic ? [topic] : [])];
  const points = hi
    ? ["टेक्स्ट, रंग और फ़ोटो सब बदल सकते हैं", "डिज़ाइन बनाना मुफ़्त है, क्रेडिट सिर्फ़ डाउनलोड या फ़ोटो का बैकग्राउंड हटाने पर लगते हैं", "डाउनलोड पर कोई वॉटरमार्क नहीं", `${prices.freeRedownloadHours} घंटे में बिना बदले वही डाउनलोड दोबारा मुफ़्त`]
    : ["Change all the text, colours and photos", "Editing is free: credits are used only when you download or remove a photo's background", "No watermark on downloads", `The same download again within ${prices.freeRedownloadHours} hours is free, if nothing was changed`];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-16 pt-8 sm:px-6">
      <Breadcrumbs locale={locale} crumbs={[...parent, { name: t.title, path: `/templates/${t.id}` }]} />
      <JsonLd data={templateSchema({ id: t.id, title: t.title, description: about(t), image: thumbSrc(t), width: t.width, height: t.height, language: t.languageCode, creator, published: t.publishedAt, updated: t.updatedAt })} />
      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid place-items-center rounded-3xl border border-line bg-white p-4 sm:p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbSrc(t)} alt={t.title} width={t.width} height={t.height} className="h-auto max-h-[72vh] w-auto max-w-full rounded-xl shadow-card" />
        </div>
        <div className="lg:sticky lg:top-24">
          <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${TIER_INFO[tier].badge}`}>{hi ? TIER_INFO[tier].labelHi : TIER_INFO[tier].label}</span>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-2 text-muted">{fmt ? `${hi ? fmt.nameHi : fmt.name} · ` : ""}{t.width} × {t.height}{video ? ` · ${hi ? "वीडियो" : "Video"}` : ""}</p>
          {t.description && <p className="mt-3">{t.description}</p>}
          {creator && <p className="mt-1 text-sm text-muted">{hi ? "डिज़ाइन बनाया:" : "Design by"} <b className="text-ink">{creator}</b></p>}

          <div className="mt-5 rounded-2xl bg-brand-soft p-5">
            <p className="text-sm font-semibold text-muted">{hi ? "एक डाउनलोड का खर्च" : "One download costs"}</p>
            <p className="font-display text-3xl font-extrabold">{credits(cost)}</p>
            <p className="mt-1 text-sm text-muted">
              {video
                ? hi ? "MP4 वीडियो के लिए।" : "For an MP4 video."
                : hi ? `PNG, JPG या PDF। HD साइज़: ${credits(Math.max(base, prices.hd))}।` : `PNG, JPG or PDF. HD sizes: ${credits(Math.max(base, prices.hd))}.`}{" "}
              {!user && (hi ? `नए अकाउंट को ${credits(prices.signupBonus)} मुफ़्त मिलते हैं।` : `New accounts get ${credits(prices.signupBonus)} free.`)}
            </p>
          </div>

          <Link href={user ? start : `/signup?next=${encodeURIComponent(start)}`} className="mt-5 flex h-13 items-center justify-center gap-2 rounded-full bg-brand px-6 py-3.5 font-bold text-white hover:bg-brand-deep">
            {tr("common.useTemplate")} <ArrowRight className="size-5" />
          </Link>
          {!user && (
            <p className="mt-3 text-center text-sm text-muted">
              {hi ? "पहले से अकाउंट है?" : "Already have an account?"} <Link href={`/login?next=${encodeURIComponent(start)}`} className="font-bold text-brand">{tr("nav.login")}</Link>
            </p>
          )}
          <ul className="mt-6 space-y-2.5 text-sm">
            {points.map((p) => <li key={p} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-[#0F7B5C]" /> {p}</li>)}
          </ul>
        </div>
      </div>
      {more.length > 1 && (
        <section className="mt-16">
          <SectionHead title={hi ? "ऐसे और डिज़ाइन" : "More like this"} href={topic?.path ?? "/templates"} linkLabel={tr("common.viewAll")} />
          <TemplateRow items={more} labels={{ use: tr("common.useTemplate"), free: tr("common.free"), premium: tr("common.premium") }} />
        </section>
      )}
    </div>
  );
}
