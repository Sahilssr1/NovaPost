import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Wand2, MousePointerClick, Download, Quote } from "lucide-react";
import { prisma } from "@/lib/db";
import { indiaToday } from "@/lib/india-time";
import { getT } from "@/lib/locale";
import { getCurrentUser } from "@/lib/auth";
import { templatesFor } from "@/lib/templates";
import { dbText } from "@/lib/i18n-account";
import { newestNow, searchHint, seasonName, trendingNow } from "@/lib/seasonal";
import { appSchema, faqSchema, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { getTestimonials } from "@/lib/settings";
import { formatINR } from "@/lib/plans";
import { ButtonLink } from "@/components/ui/Button";
import { type ShowcaseTab } from "@/components/marketing/HeroShowcase";
import { FeatureBento } from "@/components/marketing/FeatureBento";
import { ClassicHero } from "@/components/marketing/ClassicHero";
import { StoryLanding } from "@/components/marketing/story/StoryLanding";
import { landingDesign } from "@/lib/landing";
import { Reveal } from "@/components/marketing/Reveal";
import { SignedInHome } from "@/components/home/SignedInHome";
import { BusinessGrid, FAQ, faqsFor, FestivalCard, QuickCreate, QUICK_FORMATS, SectionHead, TemplateRow } from "@/components/marketing/Sections";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMeta({
  title: "Kalavix: Festival Poster & Business Post Maker, Hindi & English",
  fullTitle: true,
  description: "Make festival wishes, shop offers, invitations and WhatsApp status in minutes. Ready templates in Hindi and English. Add your logo and number, then download. Free to start.",
  path: "/",
});

export default async function HomePage({ searchParams }: { searchParams: Promise<{ design?: string }> }) {
  const { locale, t } = await getT();
  const user = await getCurrentUser();
  if (user) return <SignedInHome user={user} />;
  const design = landingDesign((await searchParams).design);
  const today = indiaToday();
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
    trendingNow(10),
    newestNow(5),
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
  const hi = locale === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  const [season, searchText] = await Promise.all([seasonName(locale), searchHint(t("hero.search"), locale)]);

  return (
    <>
      <JsonLd data={appSchema(plans.map((p) => ({ name: p.name, pricePaise: p.priceMonthlyPaise })))} />
      <JsonLd data={faqSchema(faqsFor(locale))} />
      {design === "classic" ? (
        <ClassicHero t={t} locale={locale} showcase={showcase} startHref={startHref} searchText={searchText} />
      ) : (
        <StoryLanding
          locale={locale}
          total={totalTemplates}
          season={season}
          startHref={startHref}
          labels={{ search: searchText, popular: t("hero.popular"), sub: t("hero.sub"), start: t("nav.start"), explore: t("hero.explore") }}
        />
      )}

      {/* ── Quick create ─────────────────────────────────── */}
      <section className="mt-10 py-16 bg-[#EFEAFD] sm:rounded-t-[3rem]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow={L("Quick create", "तुरंत बनाएँ")} title={t("home.quick")} sub={t("home.quickSub")} />
          <QuickCreate locale={locale} previews={quickPreviews} />
        </div>
      </section>

      {/* ── Feature bento ────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <SectionHead eyebrow={L("Built for Bharat", "भारत के लिए बना")} title={L("Everything your shop needs to look big online.", "आपकी दुकान को ऑनलाइन बड़ा दिखाने के लिए सब कुछ।")} sub={L("Not a design school. Just the tools a busy owner actually uses — every day, every festival.", "डिज़ाइन सीखने की ज़रूरत नहीं। बस वही टूल जो एक व्यस्त दुकानदार हर दिन, हर त्योहार पर इस्तेमाल करता है।")} />
        <FeatureBento locale={locale} resizeSample={resizeSample} upcoming={festivals.slice(0, 6).map((f) => (hi && f.nameHi ? f.nameHi : f.name))} />
      </section>

      {/* ── Trending ─────────────────────────────────────── */}
      <section className="cv-auto mt-20 py-20 bg-mint-soft">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow={L("🔥 Trending this week", "🔥 इस हफ़्ते ट्रेंडिंग")} title={t("home.trending")} href="/templates" linkLabel={t("common.viewAll")} />
          <TemplateRow items={trending} labels={labels} />
        </div>
      </section>

      {/* ── Festival calendar ────────────────────────────── */}
      <section className="cv-auto bg-[#FFE9D2] py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow={L("Festival calendar", "त्योहार कैलेंडर")} title={t("home.festivals")} sub={t("home.festivalsSub")} href="/festivals" linkLabel={L("Full calendar", "पूरा कैलेंडर")} />
          <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {festivals.map((f) => <div key={f.id} className="w-[290px] shrink-0 sm:w-auto"><FestivalCard f={f} locale={locale} /></div>)}
          </div>
        </div>
      </section>

      {/* ── Business categories ──────────────────────────── */}
      <section className="cv-auto py-20 bg-sun-soft">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <SectionHead eyebrow={L("For every business", "हर बिज़नेस के लिए")} title={t("home.business")} sub={t("home.businessSub")} href="/business" linkLabel={L("All categories", "सभी कैटेगरी")} />
          <BusinessGrid industries={industries} locale={locale} />
        </div>
      </section>

      {/* ── Video ────────────────────────────────────────── */}
      <section className="cv-auto mx-auto mt-20 max-w-[1400px] px-3 sm:px-5">
        <div className="rounded-[2.5rem] bg-[linear-gradient(160deg,#160C3D,#2E1A72)] px-5 py-16 text-white sm:px-10">
          <SectionHead eyebrow={L("Video & reels", "वीडियो और रील")} title={L("Make it move.", "डिज़ाइन में जान डालें।")} sub={L("Animated festival reels and promo videos. Edit like a poster, download as video.", "त्योहारों की एनिमेटेड रील और प्रोमो वीडियो। पोस्टर की तरह एडिट करें, वीडियो में डाउनलोड करें।")} href="/templates?kind=VIDEO" linkLabel={L("All video templates", "सभी वीडियो टेम्पलेट")} />
          <div className="[&_p]:text-white [&_.text-muted]:!text-white/60">
            <TemplateRow items={video} labels={labels} />
          </div>
        </div>
      </section>

      {/* ── New + free ───────────────────────────────────── */}
      <section className="cv-auto mx-auto grid max-w-[1320px] grid-cols-1 gap-16 px-4 pt-20 sm:px-6 [&>*]:min-w-0">
        <div>
          <SectionHead eyebrow={L("Just added", "अभी जोड़े गए")} title={L("New arrivals", "नए टेम्पलेट")} href="/templates?sort=newest" linkLabel={L("See what's new", "नया क्या है देखें")} />
          <TemplateRow items={newest} labels={labels} />
        </div>
        <div>
          <SectionHead eyebrow={L("Everyday essentials", "रोज़ के काम के")} title={L("Stories & status designs", "स्टोरी और स्टेटस डिज़ाइन")} href="/templates?tier=ESSENTIALS" linkLabel={L("All Essentials templates", "सभी एसेंशियल टेम्पलेट")} />
          <TemplateRow items={free} labels={labels} />
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <SectionHead eyebrow={L("How it works", "कैसे काम करता है")} title={L("Three steps. Two minutes. One great post.", "तीन स्टेप। दो मिनट। एक शानदार पोस्ट।")} />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: <MousePointerClick className="size-7" />, title: L("Pick a template", "टेम्पलेट चुनें"), body: L("Search by festival, business or occasion — or start with a blank canvas in the right size.", "त्योहार, बिज़नेस या मौके से खोजें, या सही साइज़ के खाली कैनवास से शुरू करें।"), bg: "bg-brand-soft", fg: "text-brand" },
            { icon: <Wand2 className="size-7" />, title: L("Make it yours", "अपना बनाएँ"), body: L("Tap any text to edit. Add your logo, phone and address in one click from your Brand Kit.", "किसी भी टेक्स्ट पर टैप करके बदलें। ब्रांड किट से लोगो, फ़ोन और पता एक क्लिक में जोड़ें।"), bg: "bg-coral-soft", fg: "text-coral" },
            { icon: <Download className="size-7" />, title: L("Download & share", "डाउनलोड और शेयर करें"), body: L("Export as PNG, JPG, PDF or video — ready for Instagram, WhatsApp, Facebook or print.", "PNG, JPG, PDF या वीडियो में डाउनलोड करें: Instagram, WhatsApp, Facebook या प्रिंट के लिए तैयार।"), bg: "bg-mint-soft", fg: "text-[#0F7B5C]" },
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
          <SectionHead eyebrow={L("Loved by businesses", "बिज़नेस की पसंद")} title={L("What our customers say", "हमारे ग्राहक क्या कहते हैं")} />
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
          <SectionHead eyebrow={L("Pricing", "प्राइसिंग")} title={L("Start free. Upgrade when you grow.", "मुफ़्त शुरू करें। बढ़ने पर अपग्रेड करें।")} href="/pricing" linkLabel={L("Compare plans", "प्लान की तुलना करें")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {plans.map((p) => (
              <Link key={p.id} href="/pricing" className={`flex flex-col rounded-3xl p-6 transition hover:-translate-y-1 ${p.highlight ? "bg-brand text-white shadow-lift" : "border border-line bg-white"}`}>
                <p className="font-display text-xl font-bold">{p.name}</p>
                <p className={`text-sm ${p.highlight ? "text-white/70" : "text-muted"}`}>{p.tagline && dbText(p.tagline, locale)}</p>
                <p className="mt-auto pt-5 font-display text-4xl font-extrabold">
                  {p.priceMonthlyPaise ? formatINR(p.priceMonthlyPaise) : "₹0"}
                  <span className={`text-base font-semibold ${p.highlight ? "text-white/70" : "text-muted"}`}>{L("/mo", "/महीना")}</span>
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
          <h2 className="font-display text-3xl font-extrabold sm:text-[42px]">{locale === "hi" ? "आपके सवालों के जवाब" : "Questions, answered"}</h2>
        </div>
        <FAQ locale={locale} />
      </section>

      {/* ── CTA ─────────────────────────────────────────── */}
      <section className="cv-auto mx-auto max-w-[1320px] px-4 pt-24 sm:px-6">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-coral px-8 py-14 text-white sm:px-14">
          <div className="absolute -right-10 -top-16 size-72 rounded-full bg-sun/60 blur-2xl" aria-hidden />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <h2 className="max-w-2xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">{L("Your next festival post is two minutes away.", "आपकी अगली त्योहार पोस्ट बस दो मिनट दूर है।")}</h2>
            <ButtonLink href={startHref} variant="dark" size="lg">{t("nav.start")} <ArrowRight className="size-5" /></ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
