import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatIndia, indiaToday } from "@/lib/india-time";
import type { CurrentUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { trendingNow } from "@/lib/seasonal";
import { FormatShortcuts } from "./FormatShortcuts";
import { HeroSearch } from "@/components/marketing/HeroSearch";
import { FestivalCard, TemplateRow } from "@/components/marketing/Sections";

function ago(d: Date) {
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** Home for signed-in users: search-first, one-tap formats, recent work, festival reminders. */
export async function SignedInHome({ user }: { user: CurrentUser }) {
  const { locale, t } = await getT();
  const today = indiaToday();
  const [recent, festivals, trending] = await Promise.all([
    prisma.design.findMany({ where: { userId: user.id, deletedAt: null }, orderBy: { updatedAt: "desc" }, take: 6, select: { id: true, title: true, width: true, height: true, thumbnailUrl: true, updatedAt: true } }),
    prisma.festival.findMany({
      where: { active: true, date: { gte: today } }, orderBy: { date: "asc" }, take: 4,
      include: { templates: { where: { status: "PUBLISHED", kind: "STATIC" }, take: 3, select: { id: true, title: true, width: true, height: true, thumbnailUrl: true, updatedAt: true } } },
    }),
    trendingNow(10),
  ]);
  const labels = { use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") };
  const first = user.name.split(" ")[0];

  return (
    <div className="pb-16">
      {/* ── search banner (Kalavix indigo, rangoli dot texture) ── */}
      <section className="px-2 pt-2 sm:px-4 sm:pt-4">
        <div className="grain relative overflow-hidden rounded-[1.75rem] bg-brand-deep px-4 pb-9 pt-[clamp(1.5rem,5vh,3.25rem)] text-white sm:px-8">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,#8B6BF5_0%,transparent_55%),radial-gradient(ellipse_at_bottom_right,#3B2399_0%,transparent_60%)]" aria-hidden />
          <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" aria-hidden />
          <div className="absolute -right-24 -top-24 size-72 rounded-full bg-coral/30 blur-[80px]" aria-hidden />
          <div className="absolute -bottom-28 left-10 size-64 rounded-full bg-sun/20 blur-[80px]" aria-hidden />
          <div className="relative mx-auto max-w-3xl text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="font-semibold text-white/80">Namaste, {first} 🙏</span>
              {festivals[0] && (
                <Link href={`/templates?festival=${festivals[0].slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20 hover:bg-white/15">
                  <span className="size-1.5 rounded-full bg-sun" /> {t("home.next")}: {locale === "hi" && festivals[0].nameHi ? festivals[0].nameHi : festivals[0].name} · {formatIndia(festivals[0].date, { day: "numeric", month: "short" }, locale === "hi" ? "hi-IN" : "en-IN")}
                </Link>
              )}
            </div>
            <h1 className={`mt-3 font-display text-[clamp(2rem,5.4vw,3.6rem)] font-extrabold leading-[1.02] tracking-[-0.03em] ${locale === "hi" ? "hindi leading-[1.15]" : ""}`}>
              {t("home.title1")}{" "}
              <span className="relative inline-block text-sun">
                {t("home.title2")}
                <svg viewBox="0 0 300 20" className="absolute -bottom-[0.14em] left-0 w-full" aria-hidden preserveAspectRatio="none">
                  <path d="M3 14 C 70 2, 160 2, 297 10" stroke="#FF6B4A" strokeWidth="7" fill="none" strokeLinecap="round" />
                </svg>
              </span>{" "}
              <span className="text-mint">{t("home.title3")}</span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-[15px] text-white/70">{t("home.sub")}</p>
            <div className="mt-5 flex justify-center gap-2" role="navigation" aria-label="Home sections">
              <Link href="/" aria-current="page" className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-brand">{t("home.tabHome")}</Link>
              <Link href="/templates" className="rounded-full px-4 py-1.5 text-sm font-semibold text-white/85 ring-1 ring-white/25 hover:bg-white/10">{t("home.tabTemplates")}</Link>
              <Link href="/festivals" className="rounded-full px-4 py-1.5 text-sm font-semibold text-white/85 ring-1 ring-white/25 hover:bg-white/10">{t("home.tabFestivals")}</Link>
            </div>
            <div className="mt-6 text-left">
              <HeroSearch placeholder={t("home.searchAll")} popularLabel={t("hero.popular")} searchLabel={t("common.search")} variant="light" />
            </div>
          </div>
        </div>
      </section>

      {/* ── one-tap formats ── */}
      <section className="mx-auto max-w-[1400px] px-4 pt-6 sm:px-8" aria-label="Start a design">
        <FormatShortcuts locale={locale} createLabel={t("rail.create")} />
      </section>

      {/* ── continue designing ── */}
      <section className="mx-auto max-w-[1400px] px-4 pt-8 sm:px-8">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold">{t("home.continue")}</h2>
          {recent.length > 0 && <Link href="/dashboard" className="flex items-center gap-1 text-sm font-semibold text-brand">{t("home.seeAll")} <ArrowRight className="size-4" /></Link>}
        </div>
        {recent.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-line bg-white/60 px-6 py-10 text-center text-sm text-muted">{t("home.empty")}</div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {recent.map((d) => (
              <Link key={d.id} href={`/editor/${d.id}`} prefetch={false} className="group">
                <div className="grid aspect-[4/3] grid-rows-1 place-items-center overflow-hidden rounded-2xl bg-[#F1EFF7] p-3 ring-1 ring-line transition group-hover:ring-brand">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img decoding="async" src={d.thumbnailUrl ?? `/api/designs/${d.id}/preview?v=${d.updatedAt.getTime()}`} alt="" loading="lazy" className="max-h-full max-w-full rounded-md object-contain shadow-sm" />
                </div>
                <p className="mt-2 truncate text-sm font-semibold">{d.title}</p>
                <p className="flex items-center gap-1 text-xs text-muted"><Clock className="size-3" /> {ago(d.updatedAt)} · {d.width}×{d.height}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* ── festivals coming up ── */}
      {festivals.length > 0 && (
        <section className="mx-auto max-w-[1400px] px-4 pt-12 sm:px-8">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="font-display text-2xl font-bold">{t("home.upcoming")}</h2>
            <Link href="/festivals" className="flex items-center gap-1 text-sm font-semibold text-brand">{t("home.seeAll")} <ArrowRight className="size-4" /></Link>
          </div>
          <div className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
            {festivals.map((f) => <div key={f.id} className="w-[290px] shrink-0 snap-start sm:w-auto"><FestivalCard f={f} locale={locale} /></div>)}
          </div>
        </section>
      )}

      {/* ── trending ── */}
      <section className="mx-auto max-w-[1400px] px-4 pt-12 sm:px-8">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold">{t("home.forYou")}</h2>
          <Link href="/templates" className="flex items-center gap-1 text-sm font-semibold text-brand">{t("home.seeAll")} <ArrowRight className="size-4" /></Link>
        </div>
        <TemplateRow items={trending} labels={labels} />
      </section>
    </div>
  );
}
