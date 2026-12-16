import Link from "next/link";
import { ArrowRight, Wand2, MousePointerClick, Download, BadgeCheck, Quote } from "lucide-react";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/locale";
import { getCurrentUser } from "@/lib/auth";
import { templatesFor, templateCardSelect } from "@/lib/templates";
import { getTestimonials } from "@/lib/settings";
import { formatINR } from "@/lib/plans";
import { ButtonLink } from "@/components/ui/Button";
import { HeroSearch } from "@/components/marketing/HeroSearch";
import { HeroShowcase, type ShowcaseTab } from "@/components/marketing/HeroShowcase";
import { FeatureBento } from "@/components/marketing/FeatureBento";
import { Mandala } from "@/components/marketing/Mandala";
import { Reveal } from "@/components/marketing/Reveal";
import { SignedInHome } from "@/components/home/SignedInHome";
import { BusinessGrid, FAQ, FestivalCard, QuickCreate, QUICK_FORMATS, SectionHead, TemplateRow } from "@/components/marketing/Sections";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { locale, t } = await getT();
  const user = await getCurrentUser();
  if (user) return <SignedInHome user={user} />;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [resizeSample, quickPreviews, sFest, sBiz, sSocial, sVideo, sPrint, trending, newest, free, video, festivals, industries, plans, testimonials, totalTemplates] = await Promise.all([
    // "One design. Every size." — a square design for the next festival, else any featured post.
    prisma.template
      .findFirst({
        where: { status: "PUBLISHED", kind: "STATIC", format: { in: ["festival-greeting", "instagram-post"] }, festival: { date: { gte: today }, active: true } },
        orderBy: [{ festival: { date: "asc" } }, { isFeatured: "desc" }],
        select: { id: true, updatedAt: true },
      })
      .then((t) => t ?? prisma.template.findFirst({ where: { status: "PUBLISHED", kind: "STATIC", format: "instagram-post" }, orderBy: [{ isFeatured: "desc" }, { isTrending: "desc" }], select: { id: true, updatedAt: true } })),
    // Two real designs per Quick create size, best ones first.
    Promise.all(
      QUICK_FORMATS.map((format) =>
        prisma.template.findMany({
          where: { status: "PUBLISHED", kind: "STATIC", format },
          orderBy: [{ isFeatured: "desc" }, { isTrending: "desc" }, { publishedAt: "desc" }],
          take: 2,
          select: { id: true, thumbnailUrl: true, updatedAt: true },
        }),
      ),
    ).then((lists) => Object.fromEntries(QUICK_FORMATS.map((f, i) => [f, lists[i]]))),
    templatesFor({ kind: "STATIC", format: "festival-greeting" }, 5),
    templatesFor({ kind: "STATIC", format: "business-poster" }, 5),
    templatesFor({ kind: "STATIC", format: { in: ["instagram-post", "instagram-portrait", "instagram-story", "whatsapp-status"] } }, 5),
    templatesFor({ kind: "VIDEO" }, 5),
    templatesFor({ kind: "STATIC", format: { in: ["flyer", "visiting-card", "invitation", "banner"] } }, 5),
    templatesFor({ isTrending: true, kind: "STATIC" }, 10),
    templatesFor({ kind: "STATIC" }, 5, [{ publishedAt: "desc" }]),
    templatesFor({ isPremium: false, kind: "STATIC", format: "instagram-story" }, 5),
    templatesFor({ kind: "VIDEO" }, 5),
    prisma.festival.findMany({
      where: { active: true, date: { gte: today } }, orderBy: { date: "asc" }, take: 8,
      include: { templates: { where: { status: "PUBLISHED", kind: "STATIC" }, take: 3, select: { id: true, title: true, width: true, height: true, thumbnailUrl: true, updatedAt: true } } },
    }),
    prisma.industry.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { templates: { where: { status: "PUBLISHED" } } } } } }),
    prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getTestimonials(),
    prisma.template.count({ where: { status: "PUBLISHED" } }),
  ]);
  const showcase: ShowcaseTab[] = ([
    { key: "festivals", label: "Festivals", href: "/festivals", templates: sFest },
    { key: "business", label: "Business", href: "/business", templates: sBiz },
    { key: "social", label: "Social", href: "/templates?format=instagram-post", templates: sSocial },
    { key: "video", label: "Video", href: "/templates?kind=VIDEO", templates: sVideo },
    { key: "print", label: "Print", href: "/templates?format=flyer", templates: sPrint },
  ] satisfies ShowcaseTab[]).filter((x) => x.templates.length >= 3);
  const labels = { use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") };
  const startHref = user ? "/create" : "/signup";

  return (
    <>
      {/* ── Hero: centred headline + category tabs + fanned card deck; exactly one screen tall ── */}
      {/* Pulled up under the (transparent) navbar so both read as one block */}
      <section className="-mt-[72px] flex h-[100svh] min-h-[592px] flex-col">
        <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-b-[1.75rem] bg-[linear-gradient(180deg,#160C3D_0%,#24135F_45%,#341C86_100%)] sm:rounded-b-[3rem]">
          {/* rangoli dot lattice + colour glows */}
          <div className="absolute inset-0 opacity-[0.22] [background-image:radial-gradient(#FFD447_0.9px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_65%)]" aria-hidden />
          <div className="absolute -left-24 top-10 size-72 rounded-full bg-brand/45 blur-[90px]" aria-hidden />
          <div className="absolute -right-20 top-0 size-80 rounded-full bg-coral/30 blur-[100px]" aria-hidden />
          <div className="absolute bottom-0 left-1/2 h-1/2 w-[70%] -translate-x-1/2 rounded-full bg-[#FF4F8B]/20 blur-[110px]" aria-hidden />
          <Mandala className="absolute -left-20 top-28 size-64 text-sun/[0.12] animate-[spin_90s_linear_infinite] motion-reduce:animate-none max-md:hidden" />
          <Mandala className="absolute -bottom-20 -right-16 size-72 text-coral/[0.16] animate-[spin_120s_linear_infinite_reverse] motion-reduce:animate-none max-md:hidden" />

          <div className="relative flex min-h-0 flex-1 flex-col px-4 pt-[calc(72px+clamp(0.5rem,3.5svh,2.75rem))] sm:px-10">
            <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-[clamp(0.72rem,1.6svh,0.85rem)] font-semibold text-sun ring-1 ring-white/15">
                <span className="size-2 rounded-full bg-coral" /> {t("hero.eyebrow")}
              </span>
              <h1 className={`mt-[clamp(0.5rem,2svh,1.25rem)] font-display text-[clamp(2rem,min(7.4vw,7.6svh),4.75rem)] font-extrabold leading-[1] tracking-[-0.035em] text-white ${locale === "hi" ? "hindi leading-[1.15]" : ""}`}>
                {t("hero.title1")}{" "}
                <span className="relative inline-block -rotate-2 rounded-[0.3em] bg-coral px-[0.22em] pb-[0.06em] text-white shadow-[0.08em_0.08em_0_#0B0620]">
                  {t("hero.title2")}
                </span>
                <br />
                <span className="bg-[linear-gradient(90deg,#FFD447,#FF9A3D)] bg-clip-text text-transparent">{t("hero.title3")}</span>
              </h1>
              <p className="mt-[clamp(0.5rem,1.8svh,1.1rem)] line-clamp-3 max-w-2xl text-[clamp(0.9rem,2svh,1.15rem)] text-white/70 [text-wrap:pretty] sm:line-clamp-2">{t("hero.sub")}</p>
              <div className="mt-[clamp(0.7rem,2.4svh,1.5rem)] flex w-full max-w-2xl flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1"><HeroSearch placeholder={t("hero.search")} popularLabel={t("hero.popular")} variant="light" /></div>
                <ButtonLink href={startHref} variant="sun" className="!h-[clamp(3rem,7svh,4rem)] shrink-0 !rounded-2xl !px-6 max-sm:hidden">
                  <Wand2 className="size-5" /> {t("hero.create")}
                </ButtonLink>
              </div>
            </div>
            <div className="mt-[clamp(0.75rem,2.6svh,1.75rem)] flex min-h-0 flex-1 flex-col">
              <HeroShowcase tabs={showcase} />
            </div>
          </div>
        </div>
      </section>

      {/* ── Quick create ─────────────────────────────────── */}
      <section className="mt-10 py-16 bg-[#EFEAFD] sm:rounded-t-[3rem]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow="Quick create" title={t("home.quick")} sub={t("home.quickSub")} />
          <QuickCreate locale={locale} previews={quickPreviews} />
        </div>
      </section>

      {/* ── Feature bento ────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <SectionHead eyebrow="Built for Bharat" title="Everything your shop needs to look big online." sub="Not a design school. Just the tools a busy owner actually uses — every day, every festival." />
        <FeatureBento locale={locale} resizeSample={resizeSample} />
      </section>

      {/* ── Trending ─────────────────────────────────────── */}
      <section className="cv-auto mt-20 py-20 bg-mint-soft">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow="🔥 Trending this week" title={t("home.trending")} href="/templates" linkLabel={t("common.viewAll")} />
          <TemplateRow items={trending} labels={labels} />
        </div>
      </section>

      {/* ── Festival calendar ────────────────────────────── */}
      <section className="cv-auto bg-[#FFE9D2] py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow="Festival calendar" title={t("home.festivals")} sub={t("home.festivalsSub")} href="/festivals" linkLabel="Full calendar" />
          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {festivals.map((f) => <FestivalCard key={f.id} f={f} locale={locale} />)}
          </div>
        </div>
      </section>

      {/* ── Business categories ──────────────────────────── */}
      <section className="cv-auto py-20 bg-sun-soft">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow="For every business" title={t("home.business")} sub={t("home.businessSub")} href="/business" linkLabel="All categories" />
          <BusinessGrid industries={industries} locale={locale} />
        </div>
      </section>

      {/* ── Video ────────────────────────────────────────── */}
      <section className="cv-auto mx-auto mt-20 max-w-[1400px] px-3 sm:px-5">
        <div className="rounded-[2.5rem] bg-[linear-gradient(160deg,#160C3D,#2E1A72)] px-5 py-16 text-white sm:px-10">
          <SectionHead eyebrow="Video & reels" title="Make it move." sub="Animated festival reels and promo videos. Edit like a poster, download as video." href="/templates?kind=VIDEO" linkLabel="All video templates" />
          <div className="[&_p]:text-white [&_.text-muted]:!text-white/60">
            <TemplateRow items={video} labels={labels} />
          </div>
        </div>
      </section>

      {/* ── New + free ───────────────────────────────────── */}
      <section className="cv-auto mx-auto grid max-w-[1320px] grid-cols-1 gap-16 px-4 pt-20 sm:px-6 [&>*]:min-w-0">
        <div>
          <SectionHead eyebrow="Just added" title="New arrivals" href="/templates?sort=newest" linkLabel="See what's new" />
          <TemplateRow items={newest} labels={labels} />
        </div>
        <div>
          <SectionHead eyebrow="Everyday essentials" title="Stories & status designs" href="/templates?tier=ESSENTIALS" linkLabel="All Essentials templates" />
          <TemplateRow items={free} labels={labels} />
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <SectionHead eyebrow="How it works" title="Three steps. Two minutes. One great post." />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: <MousePointerClick className="size-7" />, title: "Pick a template", body: "Search by festival, business or occasion — or start with a blank canvas in the right size.", bg: "bg-brand-soft", fg: "text-brand" },
            { icon: <Wand2 className="size-7" />, title: "Make it yours", body: "Tap any text to edit. Add your logo, phone and address in one click from your Brand Kit.", bg: "bg-coral-soft", fg: "text-coral" },
            { icon: <Download className="size-7" />, title: "Download & share", body: "Export as PNG, JPG, PDF or video — ready for Instagram, WhatsApp, Facebook or print.", bg: "bg-mint-soft", fg: "text-[#0F7B5C]" },
          ].map((s, i) => (
            <Reveal key={s.title} delay={i * 0.1}>
              <div className="relative h-full rounded-3xl border border-line bg-white p-7">
                <span className="absolute right-6 top-5 font-display text-6xl font-extrabold text-ink/5">0{i + 1}</span>
                <div className={`grid size-14 place-items-center rounded-2xl ${s.bg} ${s.fg}`}>{s.icon}</div>
                <h3 className="mt-5 font-display text-2xl font-bold">{s.title}</h3>
                <p className="mt-2 text-muted">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Testimonials (admin-managed; hidden until real ones exist) ── */}
      {testimonials.length > 0 && (
        <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
          <SectionHead eyebrow="Loved by businesses" title="What our customers say" />
          <div className="grid gap-4 md:grid-cols-3">
            {testimonials.slice(0, 6).map((r) => (
              <figure key={r.name + r.quote.slice(0, 10)} className="rounded-3xl bg-white p-7 shadow-card ring-1 ring-ink/5">
                <Quote className="size-8 text-coral" />
                <blockquote className="mt-3 text-lg">{r.quote}</blockquote>
                <figcaption className="mt-5 text-sm"><strong>{r.name}</strong><span className="text-muted"> · {r.role}{r.city ? `, ${r.city}` : ""}</span></figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── Pricing teaser ───────────────────────────────── */}
      <section className="cv-auto mt-20 py-20 bg-[#EFEAFD]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow="Pricing" title="Start free. Upgrade when you grow." href="/pricing" linkLabel="Compare plans" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {plans.map((p) => (
              <Link key={p.id} href="/pricing" className={`rounded-3xl p-6 transition hover:-translate-y-1 ${p.highlight ? "bg-brand text-white shadow-lift" : "border border-line bg-white"}`}>
                <p className="font-display text-xl font-bold">{p.name}</p>
                <p className={`text-sm ${p.highlight ? "text-white/70" : "text-muted"}`}>{p.tagline}</p>
                <p className="mt-5 font-display text-4xl font-extrabold">
                  {p.priceMonthlyPaise ? formatINR(p.priceMonthlyPaise) : "₹0"}
                  <span className={`text-base font-semibold ${p.highlight ? "text-white/70" : "text-muted"}`}>/mo</span>
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <div className="mb-8 text-center">
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-coral">FAQ</p>
          <h2 className="font-display text-3xl font-extrabold sm:text-[42px]">Questions, answered</h2>
        </div>
        <FAQ />
      </section>

      {/* ── CTA ─────────────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-coral px-8 py-14 text-white sm:px-14">
          <div className="absolute -right-10 -top-16 size-72 rounded-full bg-sun/60 blur-2xl" aria-hidden />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <h2 className="max-w-2xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">Your next festival post is two minutes away.</h2>
            <ButtonLink href={startHref} variant="dark" size="lg">{t("nav.start")} <ArrowRight className="size-5" /></ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
