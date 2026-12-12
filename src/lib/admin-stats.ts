import "server-only";
import { prisma } from "./db";

/** yyyy-mm-dd in the server's own timezone (toISOString would shift IST dates back a day). */
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function getAdminStats() {
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 86400000);
  const d14 = new Date(now.getTime() - 13 * 86400000);
  d14.setHours(0, 0, 0, 0);
  const [users, users30, templates, drafts, designs, downloads30, revenue, activeSubs, topTemplates, downloadsByFormat, recentUsers, recentDownloads, recentActivity] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: d30 } } }),
    prisma.template.count({ where: { status: "PUBLISHED" } }),
    prisma.template.count({ where: { status: "DRAFT" } }),
    prisma.design.count(),
    prisma.download.count({ where: { createdAt: { gte: d30 } } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amountPaise: true } }),
    prisma.subscription.groupBy({ by: ["planId"], where: { status: "ACTIVE", currentPeriodEnd: { gt: now } }, _count: true }),
    prisma.template.findMany({ orderBy: { useCount: "desc" }, take: 8, select: { id: true, title: true, useCount: true, format: true } }),
    prisma.download.groupBy({ by: ["format"], _count: true }),
    prisma.user.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true } }),
    prisma.download.findMany({ where: { createdAt: { gte: d14 } }, select: { createdAt: true } }),
    prisma.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 15, include: { user: { select: { name: true, email: true } } } }),
  ]);
  const plans = await prisma.plan.findMany({ select: { id: true, name: true } });
  const days: { day: string; signups: number; downloads: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(d14.getTime() + i * 86400000);
    const key = dayKey(d);
    days.push({
      day: key,
      signups: recentUsers.filter((u) => dayKey(u.createdAt) === key).length,
      downloads: recentDownloads.filter((u) => dayKey(u.createdAt) === key).length,
    });
  }
  return {
    totals: { users, users30, templates, drafts, designs, downloads30, revenuePaise: revenue._sum.amountPaise ?? 0 },
    activeSubs: activeSubs.map((s) => ({ plan: plans.find((p) => p.id === s.planId)?.name ?? "?", count: s._count })),
    topTemplates,
    downloadsByFormat: downloadsByFormat.map((d) => ({ format: d.format, count: d._count })),
    days,
    recentActivity,
  };
}
