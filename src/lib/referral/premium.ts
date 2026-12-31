import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Free plan days (milestones, credit passes). A reward never replaces a plan someone paid for:
 * no plan running → it starts now; the same plan → its days are added; another plan → it waits until that one ends.
 */
type Tx = Prisma.TransactionClient;
const DAY = 86_400_000;
const daysUntil = (from: Date, to: Date) => Math.max(0, Math.ceil((to.getTime() - from.getTime()) / DAY));

const running = (tx: Tx, userId: string, now: Date) => tx.subscription.findFirst({ where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: now } }, orderBy: { currentPeriodEnd: "desc" } });

/** Queues days once per key and starts them if possible. A reward that was taken back gives back only the days that were taken. */
export async function givePremium(tx: Tx, g: { key: string; userId: string; planCode: string; days: number; source: "MILESTONE" | "PASS" }) {
  if (g.days <= 0) return;
  const have = await tx.premiumGrant.findUnique({ where: { key: g.key } });
  if (have) {
    if (have.status !== "REVOKED" || !have.daysTaken) return;
    await tx.premiumGrant.update({ where: { id: have.id }, data: { status: "QUEUED", daysLeft: have.daysTaken, daysTaken: 0, startsAt: null, endsAt: null, subscriptionId: null } });
  } else {
    // the settings name the plan; if it was renamed meanwhile, the biggest plan is given rather than nothing
    const plan = (await tx.plan.findUnique({ where: { code: g.planCode } })) ?? (await tx.plan.findFirstOrThrow({ orderBy: { sortOrder: "desc" } }));
    await tx.premiumGrant.create({ data: { key: g.key, userId: g.userId, planId: plan.id, source: g.source, days: g.days, daysLeft: g.days } });
  }
  await startPremium(tx, g.userId);
}

/** Starts waiting days that can start now. Safe to call at any time. */
export async function startPremium(tx: Tx, userId: string) {
  const waiting = await tx.premiumGrant.findMany({ where: { userId, status: "QUEUED", daysLeft: { gt: 0 } }, orderBy: { createdAt: "asc" } });
  let started = 0;
  for (const g of waiting) {
    const now = new Date();
    const sub = await running(tx, userId, now);
    if (sub && sub.planId !== g.planId) continue;
    const startsAt = sub?.currentPeriodEnd ?? now;
    const endsAt = new Date(startsAt.getTime() + g.daysLeft * DAY);
    let id = sub?.id;
    if (sub) await tx.subscription.update({ where: { id: sub.id }, data: { currentPeriodEnd: endsAt, reminderSentAt: null } });
    else {
      id = (await tx.subscription.create({ data: { userId, planId: g.planId, status: "ACTIVE", interval: "MONTHLY", source: "REWARD", currentPeriodStart: now, currentPeriodEnd: endsAt } })).id;
      await tx.user.update({ where: { id: userId }, data: { planCreditsPeriod: null } }); // the plan's credits come with the next wallet read
    }
    await tx.premiumGrant.update({ where: { id: g.id }, data: { status: "STARTED", daysLeft: 0, startsAt, endsAt, subscriptionId: id } });
    started++;
  }
  return started;
}

/** Call before running plans are ended for a new one: reward days that weren't used yet go back in the queue. */
export async function requeuePremium(tx: Tx, userId: string) {
  const now = new Date();
  const subs = await tx.subscription.findMany({ where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: now } }, select: { id: true } });
  const grants = await tx.premiumGrant.findMany({ where: { userId, status: "STARTED", endsAt: { gt: now }, subscriptionId: { in: subs.map((s) => s.id) } } });
  for (const g of grants) {
    const left = daysUntil(g.startsAt! > now ? g.startsAt! : now, g.endsAt!);
    await tx.premiumGrant.update({ where: { id: g.id }, data: { status: "QUEUED", daysLeft: Math.min(left, g.days), startsAt: null, endsAt: null, subscriptionId: null } });
  }
}

/** Takes back the days that weren't used yet. */
export async function takeBackPremium(tx: Tx, key: string): Promise<number> {
  const g = await tx.premiumGrant.findUnique({ where: { key } });
  if (!g || g.status === "REVOKED") return 0;
  let taken = g.status === "QUEUED" ? g.daysLeft : 0;
  const now = new Date();
  if (g.status === "STARTED" && g.endsAt! > now && g.subscriptionId) {
    const sub = await tx.subscription.findUnique({ where: { id: g.subscriptionId } });
    if (sub?.status === "ACTIVE" && sub.currentPeriodEnd > now) {
      taken = daysUntil(g.startsAt! > now ? g.startsAt! : now, g.endsAt!);
      const end = new Date(sub.currentPeriodEnd.getTime() - taken * DAY);
      const over = end.getTime() <= now.getTime() + 60_000;
      await tx.subscription.update({ where: { id: sub.id }, data: over ? { status: "CANCELLED" } : { currentPeriodEnd: end } });
      if (over) await tx.user.update({ where: { id: g.userId }, data: { planCreditsPeriod: null } });
      // later rewards in the same plan move forward
      const later = await tx.premiumGrant.findMany({ where: { subscriptionId: sub.id, status: "STARTED", startsAt: { gte: g.endsAt! }, id: { not: g.id } } });
      for (const l of later) await tx.premiumGrant.update({ where: { id: l.id }, data: { startsAt: new Date(l.startsAt!.getTime() - taken * DAY), endsAt: new Date(l.endsAt!.getTime() - taken * DAY) } });
    }
  }
  await tx.premiumGrant.update({ where: { id: g.id }, data: { status: "REVOKED", daysTaken: taken, daysLeft: 0 } });
  return taken;
}

/** A paid period was taken out of a plan (a refund): the reward days that come after it move forward with it. */
export async function shiftPremium(tx: Tx, subscriptionId: string, after: Date, ms: number) {
  const later = await tx.premiumGrant.findMany({ where: { subscriptionId, status: "STARTED", startsAt: { gte: after } } });
  for (const g of later) await tx.premiumGrant.update({ where: { id: g.id }, data: { startsAt: new Date(g.startsAt!.getTime() - ms), endsAt: new Date(g.endsAt!.getTime() - ms) } });
}
