import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/locale";
import { FestivalCard, typeLabel } from "@/components/marketing/Sections";
import { FESTIVAL_TYPES } from "@/lib/validation";
import { formatIndia, indiaToday } from "@/lib/india-time";

export const metadata: Metadata = pageMeta({ title: "Indian festival calendar with ready posters", description: "Dates of upcoming Indian festivals, national days and awareness days, each with ready posters and wishes in Hindi and English. Lunar dates are marked tentative.", path: "/festivals" });
export const dynamic = "force-dynamic";

const GROUPS: Record<string, string> = { HINDU: "Hindu", MUSLIM: "Muslim", SIKH: "Sikh", CHRISTIAN: "Christian", JAIN: "Jain", BUDDHIST: "Buddhist", NATIONAL: "National days", INTERNATIONAL: "International days", REGIONAL: "Regional", ANNIVERSARY: "Birth anniversaries", AWARENESS: "Awareness days" };

export default async function FestivalsPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const { locale } = await getT();
  const today = indiaToday();
  const validType = type && (FESTIVAL_TYPES as readonly string[]).includes(type) ? type : undefined;
  const festivals = await prisma.festival.findMany({
    where: { active: true, date: { gte: today }, ...(validType ? { type: validType } : {}) },
    orderBy: { date: "asc" },
    include: { templates: { where: { status: "PUBLISHED", kind: "STATIC" }, take: 3, select: { id: true, title: true, width: true, height: true, thumbnailUrl: true, updatedAt: true } } },
  });
  const byMonth = new Map<string, typeof festivals>();
  for (const f of festivals) {
    const key = formatIndia(f.date, { month: "long", year: "numeric" });
    byMonth.set(key, [...(byMonth.get(key) ?? []), f]);
  }
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-8 sm:px-6">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Festival calendar</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Never miss a festival post</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">Upcoming festivals, national days and awareness days — each with ready designs. Lunar-calendar dates are marked tentative.</p>
      <nav className="mt-6 flex gap-2 overflow-x-auto pb-2 scrollbar-none" aria-label="Filter by type">
        <Link href="/festivals" className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${!validType ? "bg-ink text-white" : "border border-line bg-white"}`}>All</Link>
        {FESTIVAL_TYPES.map((t) => (
          <Link key={t} href={`/festivals?type=${t}`} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${validType === t ? "bg-ink text-white" : "border border-line bg-white"}`}>
            {GROUPS[t] ?? typeLabel(t)}
          </Link>
        ))}
      </nav>
      {festivals.length === 0 && <p className="mt-16 text-center text-muted">No upcoming events in this category yet.</p>}
      {[...byMonth.entries()].map(([month, list]) => (
        <section key={month} className="mt-12">
          <h2 className="mb-5 font-display text-2xl font-bold">{month}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((f) => <FestivalCard key={f.id} f={f} locale={locale} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
