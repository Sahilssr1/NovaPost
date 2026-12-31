import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatIndia, indiaDaysUntil, indiaToday } from "@/lib/india-time";
import { getT } from "@/lib/locale";
import { pageMeta } from "@/lib/seo";
import { searchTemplates } from "@/lib/templates";
import { festivalKey, festivalPath, findFestival } from "@/lib/topics";
import { TopicPage } from "@/components/seo/TopicPage";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

/** "Diwali 2027", but not "New Year 2027 2027". */
const withYear = (name: string, d: Date) => `${name} ${formatIndia(d, { year: "numeric" })}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await findFestival((await params).slug);
  if (!f) return { title: "Festival not found", robots: { index: false } };
  const designs = await prisma.template.count({ where: { status: "PUBLISHED", festival: { name: f.name } } });
  return pageMeta({
    title: `${withYear(f.name, f.date)} posters & wishes`,
    description: `${f.name} ${formatIndia(f.date, { day: "numeric", month: "long", year: "numeric" })}: ready ${f.name} posters, wishes and WhatsApp status in Hindi and English. Add your shop name and logo, then download.`,
    path: festivalPath(f.slug),
    index: designs > 0,
  });
}

export default async function FestivalPage({ params }: Props) {
  const { slug } = await params;
  const f = await findFestival(slug);
  // an address with the year in it moves to the lasting one
  if (!f && /-\d{4}$/.test(slug) && (await findFestival(festivalKey(slug)))) permanentRedirect(festivalPath(slug));
  if (!f) notFound();
  const [text, user] = await Promise.all([getT(), getCurrentUser()]);
  const { locale } = text;
  const hi = locale === "hi";
  const [found, others] = await Promise.all([
    searchTemplates({ festival: f.slug, sort: "trending", page: 1, pageSize: 24 }, user?.id),
    prisma.festival.findMany({ where: { active: true, date: { gte: indiaToday() }, name: { not: f.name }, templates: { some: { status: "PUBLISHED" } } }, orderBy: { date: "asc" }, take: 14, select: { slug: true, name: true, nameHi: true } }),
  ]);
  const name = hi && f.nameHi ? f.nameHi : f.name;
  const day = (d: Date) => formatIndia(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, hi ? "hi-IN" : "en-IN");
  const left = indiaDaysUntil(f.date);
  const over = indiaDaysUntil(f.endDate ?? f.date) < 0;
  const range = f.endDate && indiaDaysUntil(f.endDate) > left;
  const when = hi
    ? `${name} ${day(f.date)}${range ? ` से ${day(f.endDate!)} तक` : " को"} ${over ? "था" : "है"}।`
    : `${name} ${over ? "was" : "is"} ${range ? "from" : "on"} ${day(f.date)}${range ? ` to ${day(f.endDate!)}` : ""}.`;
  const tentative = !f.isTentative ? "" : hi ? " यह तारीख संभावित है: जगह या चाँद दिखने के हिसाब से एक दिन बदल सकती है।" : " This date is tentative: it can change by a day with the region or the sighting of the moon.";
  const title = hi ? `${withYear(name, f.date)}: पोस्टर और शुभकामनाएँ` : `${withYear(name, f.date)} posters and wishes`;
  return (
    <TopicPage
      {...text}
      topic={name}
      path={festivalPath(f.slug)}
      crumbs={[{ name: hi ? "त्योहार" : "Festivals", path: "/festivals" }, { name, path: festivalPath(f.slug) }]}
      eyebrow={over ? (hi ? "त्योहार" : "Festival") : left <= 0 ? (hi ? "आज" : "Today") : left === 1 ? (hi ? "कल" : "Tomorrow") : hi ? `${left} दिन बाकी` : `${left} days to go`}
      title={title}
      lead={`${when}${tentative} ${hi ? "तैयार डिज़ाइन चुनें, अपनी दुकान का नाम और लोगो जोड़ें, और WhatsApp या Instagram पर भेजें।" : "Pick a ready design, add your shop name and logo, and post it on WhatsApp or Instagram."}`}
      items={found.items}
      total={found.total}
      allHref={`/templates?festival=${f.slug}`}
      questions={[{ q: hi ? `${withYear(name, f.date)} में कब है?` : `When is ${withYear(name, f.date)}?`, a: `${when}${tentative}` }]}
      related={{ title: hi ? "आने वाले त्योहार" : "Coming up next", links: others.map((o) => ({ label: hi && o.nameHi ? o.nameHi : o.name, href: festivalPath(o.slug) })) }}
    />
  );
}
