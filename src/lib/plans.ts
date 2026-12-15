import "server-only";
import { prisma } from "./db";

export type PlanLimits = {
  monthlyCredits?: number; // download credits each month
  maxDesigns: number; // -1 = unlimited
  maxBrandKits: number;
  premiumTemplates: boolean; // kept for older plans; includedTier wins
  includedTier?: string; // ESSENTIALS | PREMIUM | EXCLUSIVE | CORPORATE: tiers at the standard price
  maxExportScale: number;
  pdfExport: boolean;
  videoExport: boolean;
  aiCreditsMonthly: number;
  uploadsMb: number;
  teamSeats: number;
};

export const FALLBACK_LIMITS: PlanLimits = {
  maxDesigns: 25, maxBrandKits: 1, premiumTemplates: false, maxExportScale: 1, pdfExport: false, videoExport: false, aiCreditsMonthly: 0, uploadsMb: 100, teamSeats: 1,
};

export type Entitlements = { planCode: string; planName: string; limits: PlanLimits; periodEnd: Date | null; subscriptionId: string | null };

/** Resolves the user's active plan. Expired subscriptions fall back to FREE. */
export async function getEntitlements(userId: string): Promise<Entitlements> {
  const now = new Date();
  const sub = await prisma.subscription.findFirst({
    where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: now } },
    orderBy: { currentPeriodEnd: "desc" },
    include: { plan: true },
  });
  if (sub) return { planCode: sub.plan.code, planName: sub.plan.name, limits: { ...FALLBACK_LIMITS, ...(sub.plan.limits as object) }, periodEnd: sub.currentPeriodEnd, subscriptionId: sub.id };
  const free = await prisma.plan.findUnique({ where: { code: "FREE" } });
  return { planCode: "FREE", planName: free?.name ?? "Free", limits: { ...FALLBACK_LIMITS, ...((free?.limits as object) ?? {}) }, periodEnd: null, subscriptionId: null };
}

export async function aiCreditsUsedThisMonth(userId: string) {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  return prisma.activityLog.count({ where: { userId, action: { startsWith: "ai." }, createdAt: { gte: start } } });
}

export const formatINR = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);
