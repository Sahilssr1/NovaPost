import "server-only";
import { prisma } from "./db";
import { WELCOME_USED } from "./welcome-credits";

const DAY = 86400000;
/** India time (UTC+5:30): the server may run in UTC, but "today" means today in India. */
const IST = 330 * 60000;
/** Start of the India day that contains `t`, as a real Date. */
const istDayStart = (t: number) => new Date(Math.floor((t + IST) / DAY) * DAY - IST);
/** yyyy-mm-dd of the India day that contains `d`. */
const istKey = (d: Date) => new Date(d.getTime() + IST).toISOString().slice(0, 10);

export type DayRow = { day: string; published: number; created: number; imported: number; signups: number; downloads: number; revenuePaise: number };

/** `full`: for admins. Editors get the same page without money and without customers' names and emails. */
export async function getAdminStats(full: boolean) {
  const now = Date.now();
  const today = istDayStart(now);
  const yesterday = new Date(today.getTime() - DAY);
  const d30 = new Date(now - 30 * DAY);
  const d14 = new Date(today.getTime() - 13 * DAY);
  const imported = { tags: { some: { tag: { name: "imported" } } } };

  const [
    users, users30, templates, drafts, archived, pendingReview, designs, downloads30, revenue, activeSubs,
    topTemplates, downloadsByFormat, recentActivity, recentlyPublished, liveByTier, liveByFormat,
    newTemplates, publishedRows, recentUsers, recentDownloads, recentPayments,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: d30 } } }),
    prisma.template.count({ where: { status: "PUBLISHED" } }),
    prisma.template.count({ where: { status: "DRAFT" } }),
    prisma.template.count({ where: { status: "ARCHIVED" } }),
    prisma.template.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.design.count({ where: { deletedAt: null } }),
    prisma.download.count({ where: { createdAt: { gte: d30 } } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amountPaise: true } }),
    prisma.subscription.groupBy({ by: ["planId"], where: { status: "ACTIVE", currentPeriodEnd: { gt: new Date(now) } }, _count: true }),
    prisma.template.findMany({ orderBy: { useCount: "desc" }, take: 6, select: { id: true, title: true, useCount: true, format: true, thumbnailUrl: true, updatedAt: true } }),
    prisma.download.groupBy({ by: ["format"], _count: true }),
    prisma.activityLog.findMany({ where: { action: full ? { not: WELCOME_USED } : { startsWith: "template." } }, orderBy: { createdAt: "desc" }, take: 8, include: { user: { select: { name: true } } } }),
    prisma.template.findMany({
      where: { status: "PUBLISHED", publishedAt: { not: null } },
      orderBy: { publishedAt: "desc" },
      take: 18,
      select: { id: true, title: true, format: true, tier: true, thumbnailUrl: true, updatedAt: true, publishedAt: true },
    }),
    prisma.template.groupBy({ by: ["tier"], where: { status: "PUBLISHED" }, _count: true }),
    prisma.template.groupBy({ by: ["format"], where: { status: "PUBLISHED" }, _count: true }),
    prisma.template.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true, tags: { select: { tag: { select: { name: true } } } } } }),
    prisma.template.findMany({ where: { publishedAt: { gte: d14 } }, select: { publishedAt: true } }),
    prisma.user.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true } }),
    prisma.download.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true } }),
    prisma.payment.findMany({ where: { status: "PAID", createdAt: { gte: d14 } }, select: { createdAt: true, amountPaise: true } }),
  ]);
  // festivals: this India month for the calendar, and the next 60 days for the "coming up" list
  const nowIst = new Date(now + IST);
  const monthStart = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), 1) - IST);
  const monthEnd = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth() + 1, 1) - IST);
  const [plans, festivals, newUsers] = await Promise.all([
    prisma.plan.findMany({ select: { id: true, name: true } }),
    prisma.festival.findMany({
      where: { active: true, date: { gte: monthStart < today ? monthStart : today, lt: new Date(Math.max(monthEnd.getTime(), today.getTime() + 60 * DAY)) } },
      orderBy: { date: "asc" },
      select: { id: true, name: true, date: true, isTentative: true, _count: { select: { templates: { where: { status: "PUBLISHED" } } } } },
    }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, name: true, createdAt: true } }),
  ]);

  const days: DayRow[] = [];
  const index = new Map<string, DayRow>();
  for (let i = 0; i < 14; i++) {
    const row: DayRow = { day: istKey(new Date(d14.getTime() + i * DAY)), published: 0, created: 0, imported: 0, signups: 0, downloads: 0, revenuePaise: 0 };
    days.push(row);
    index.set(row.day, row);
  }
  const bump = (d: Date | null, f: (r: DayRow) => void) => {
    const r = d && index.get(istKey(d));
    if (r) f(r);
  };
  for (const t of newTemplates) bump(t.createdAt, (r) => (r.created++, t.tags.some((x) => x.tag.name === "imported") && r.imported++));
  for (const t of publishedRows) bump(t.publishedAt, (r) => r.published++);
  for (const u of recentUsers) bump(u.createdAt, (r) => r.signups++);
  for (const d of recentDownloads) bump(d.createdAt, (r) => r.downloads++);
  if (full) for (const p of recentPayments) bump(p.createdAt, (r) => (r.revenuePaise += p.amountPaise));

  const todayRow = days[days.length - 1];
  const yesterdayRow = days[days.length - 2];
  const [importedTotal] = await Promise.all([prisma.template.count({ where: imported })]);

  return {
    today: todayRow,
    yesterday: yesterdayRow,
    todayDate: today,
    yesterdayDate: yesterday,
    totals: { users, users30, templates, drafts, archived, pendingReview, designs, downloads30, importedTotal, revenuePaise: full ? (revenue._sum.amountPaise ?? 0) : 0 },
    activeSubs: !full ? [] : activeSubs.map((s) => ({ plan: plans.find((p) => p.id === s.planId)?.name ?? "?", count: s._count })),
    topTemplates,
    recentlyPublished,
    liveByTier: liveByTier.map((t) => ({ tier: t.tier, count: t._count })),
    liveByFormat: liveByFormat.map((f) => ({ format: f.format, count: f._count })).sort((a, b) => b.count - a.count),
    downloadsByFormat: downloadsByFormat.map((d) => ({ format: d.format, count: d._count })).sort((a, b) => b.count - a.count),
    days,
    recentActivity,
    newUsers: full ? newUsers : [],
    month: { start: monthStart, key: istKey(monthStart).slice(0, 7), todayKey: istKey(today) },
    festivals: festivals.map((f) => ({ id: f.id, name: f.name, day: istKey(f.date), tentative: f.isTentative, live: f._count.templates })),
  };
}
