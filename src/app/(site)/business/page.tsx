import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/locale";
import { BusinessGrid, SectionHead, TemplateRow } from "@/components/marketing/Sections";
import { templatesFor } from "@/lib/templates";

export const metadata: Metadata = pageMeta({ title: "Business posters & offers by industry", description: "Ready posters, offers, visiting cards and ads for restaurants, real estate, healthcare, education, salons, shops and more. Add your logo and number in one click.", path: "/business" });
export const dynamic = "force-dynamic";

export default async function BusinessPage() {
  const { locale, t } = await getT();
  const [industries, offers] = await Promise.all([
    prisma.industry.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { templates: { where: { status: "PUBLISHED" } } } } } }),
    templatesFor({ category: { slug: "offers" }, kind: "STATIC" }, 10),
  ]);
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-8 sm:px-6">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Business categories</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Marketing made for your business</h1>
      <p className="mb-10 mt-2 max-w-2xl text-lg text-muted">Pick your industry for promotions, offers, ads, banners and visiting cards. Your logo and contact details go in with one click.</p>
      <BusinessGrid industries={industries} locale={locale} />
      <section className="mt-20">
        <SectionHead eyebrow="Sale & offers" title="Promotions that sell" href="/templates?category=offers" linkLabel={t("common.viewAll")} />
        <TemplateRow items={offers} labels={{ use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") }} />
      </section>
    </div>
  );
}
