import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { pageMeta } from "@/lib/seo";
import { searchTemplates } from "@/lib/templates";
import { findIndustry, industryPath } from "@/lib/topics";
import { TopicPage } from "@/components/seo/TopicPage";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ind = await findIndustry((await params).slug);
  if (!ind) return { title: "Page not found", robots: { index: false } };
  const designs = await prisma.template.count({ where: { status: "PUBLISHED", industryId: ind.id } });
  return pageMeta({
    title: `${ind.name}: posters, offers & visiting cards`,
    description: `${ind.name}: ready designs for India. Offer posters, Instagram posts, WhatsApp status and visiting cards. Change the text, add your logo and number, and download.`,
    path: industryPath(ind.slug),
    index: designs > 0,
  });
}

export default async function IndustryPage({ params }: Props) {
  const ind = await findIndustry((await params).slug);
  if (!ind) notFound();
  const [text, user] = await Promise.all([getT(), getCurrentUser()]);
  const hi = text.locale === "hi";
  const [found, others] = await Promise.all([
    searchTemplates({ industry: ind.slug, sort: "trending", page: 1, pageSize: 24 }, user?.id),
    prisma.industry.findMany({ where: { active: true, id: { not: ind.id }, templates: { some: { status: "PUBLISHED" } } }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, nameHi: true } }),
  ]);
  const name = hi && ind.nameHi ? ind.nameHi : ind.name;
  return (
    <TopicPage
      {...text}
      topic={name}
      path={industryPath(ind.slug)}
      crumbs={[{ name: hi ? "बिज़नेस" : "Business", path: "/business" }, { name, path: industryPath(ind.slug) }]}
      eyebrow={hi ? "आपके बिज़नेस के लिए" : "For your business"}
      title={hi ? `${name}: पोस्टर, ऑफ़र और विज़िटिंग कार्ड` : `${name}: posters, offers and visiting cards`}
      lead={ind.description || (hi ? `${name} के लिए तैयार डिज़ाइन। शब्द और फ़ोटो बदलें, अपना लोगो और नंबर जोड़ें, और WhatsApp, Instagram या प्रिंट के लिए डाउनलोड करें।` : `Ready designs for ${name}. Change the words and photo, add your logo and number, and download for WhatsApp, Instagram or print.`)}
      items={found.items}
      total={found.total}
      allHref={`/templates?industry=${ind.slug}`}
      related={{ title: hi ? "दूसरे बिज़नेस" : "Other businesses", links: others.map((o) => ({ label: hi && o.nameHi ? o.nameHi : o.name, href: industryPath(o.slug) })) }}
    />
  );
}
