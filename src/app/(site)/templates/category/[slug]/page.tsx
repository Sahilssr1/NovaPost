import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { pageMeta } from "@/lib/seo";
import { searchTemplates } from "@/lib/templates";
import { categoryPath, findCategory } from "@/lib/topics";
import { TopicPage } from "@/components/seo/TopicPage";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await findCategory((await params).slug);
  if (!c) return { title: "Page not found", robots: { index: false } };
  const designs = await prisma.template.count({ where: { status: "PUBLISHED", categoryId: c.id } });
  return pageMeta({
    title: `${c.name}: ready-to-edit templates`,
    description: `${c.name} templates for Indian shops and families, in Hindi and English. Edit online, add your logo and number, and download as PNG, JPG, PDF or video.`,
    path: categoryPath(c.slug),
    index: designs > 0,
  });
}

export default async function CategoryPage({ params }: Props) {
  const c = await findCategory((await params).slug);
  if (!c) notFound();
  const [text, user] = await Promise.all([getT(), getCurrentUser()]);
  const hi = text.locale === "hi";
  const [found, others] = await Promise.all([
    searchTemplates({ category: c.slug, sort: "trending", page: 1, pageSize: 24 }, user?.id),
    prisma.category.findMany({ where: { active: true, id: { not: c.id }, templates: { some: { status: "PUBLISHED" } } }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, nameHi: true } }),
  ]);
  const name = hi && c.nameHi ? c.nameHi : c.name;
  return (
    <TopicPage
      {...text}
      topic={name}
      path={categoryPath(c.slug)}
      crumbs={[{ name: hi ? "टेम्पलेट" : "Templates", path: "/templates" }, { name, path: categoryPath(c.slug) }]}
      eyebrow={hi ? "टेम्पलेट" : "Templates"}
      title={hi ? `${name}: तैयार टेम्पलेट` : `${name}: ready-to-edit templates`}
      lead={hi ? "एक डिज़ाइन चुनें, टेक्स्ट, रंग और फ़ोटो बदलें, अपना लोगो जोड़ें और मिनटों में डाउनलोड करें।" : "Pick a design, change the text, colours and photo, add your logo, and download it in minutes."}
      items={found.items}
      total={found.total}
      allHref={`/templates?category=${c.slug}`}
      related={{ title: hi ? "दूसरी कैटेगरी" : "Other categories", links: others.map((o) => ({ label: hi && o.nameHi ? o.nameHi : o.name, href: categoryPath(o.slug) })) }}
    />
  );
}
