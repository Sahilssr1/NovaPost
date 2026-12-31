import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Reward credits. They sit in the normal wallet (User.credits), so they work everywhere credits work. Each reward also has a
 * CreditGrant row that knows how many of its credits are left and when they run out. Reward credits are spent before bought ones.
 * Everything here runs inside a database transaction and writes the wallet history, like lib/credits.ts.
 */
type Tx = Prisma.TransactionClient;
const DAY = 86_400_000;

async function change(tx: Tx, userId: string, delta: number, reason: string, note: string, ref: string) {
  const u = await tx.user.update({ where: { id: userId }, data: { credits: { increment: delta } }, select: { credits: true, planCredits: true } });
  await tx.creditTxn.create({ data: { userId, delta, reason, note, ref, balance: u.credits + u.planCredits } });
}

/**
 * Gives a reward once per key. A reward that was taken back can be earned again, but then only the credits that were really
 * taken come back, so nobody ever gets more than the reward once. Returns the credits given now.
 */
export async function giveCredits(tx: Tx, g: { key: string; userId: string; source: string; amount: number; reason: "REFERRAL" | "MILESTONE"; note: string; expiryDays: number }) {
  const expiresAt = g.expiryDays > 0 ? new Date(Date.now() + g.expiryDays * DAY) : null;
  const have = await tx.creditGrant.findUnique({ where: { key: g.key } });
  if (have && (have.status !== "REVERSED" || have.userId !== g.userId)) return 0;
  const amount = have ? have.takenBack : g.amount;
  if (have) await tx.creditGrant.update({ where: { id: have.id }, data: { status: "ACTIVE", takenBack: 0, remaining: amount, expiresAt } });
  else if (amount > 0) await tx.creditGrant.create({ data: { key: g.key, userId: g.userId, source: g.source, amount, remaining: amount, expiresAt } });
  if (amount > 0) await change(tx, g.userId, amount, g.reason, g.note, g.key);
  return amount;
}

/** Takes back what is left of a reward. Credits that were already used, and credits the person bought, are never touched. */
export async function takeBackReward(tx: Tx, key: string, note: string): Promise<{ due: number; taken: number }> {
  const g = await tx.creditGrant.findUnique({ where: { key } });
  if (!g || g.status === "REVERSED") return { due: 0, taken: 0 };
  const u = await tx.user.findUniqueOrThrow({ where: { id: g.userId }, select: { credits: true } });
  const taken = Math.max(0, Math.min(g.remaining, u.credits));
  await tx.creditGrant.update({ where: { id: g.id }, data: { status: "REVERSED", takenBack: taken, remaining: 0 } });
  if (taken) await change(tx, g.userId, -taken, "REVERSAL", note, key);
  return { due: g.amount, taken };
}

/** After `n` wallet credits were spent: the ones that run out first are used first. */
export async function useLots(tx: Tx, userId: string, n: number) {
  if (n <= 0) return;
  const lots = await tx.creditGrant.findMany({ where: { userId, status: "ACTIVE", remaining: { gt: 0 } } });
  const last = Number.MAX_SAFE_INTEGER;
  lots.sort((a, b) => (a.expiresAt?.getTime() ?? last) - (b.expiresAt?.getTime() ?? last) || a.createdAt.getTime() - b.createdAt.getTime());
  for (const g of lots) {
    if (n <= 0) break;
    const use = Math.min(n, g.remaining);
    await tx.creditGrant.update({ where: { id: g.id }, data: { remaining: g.remaining - use } });
    n -= use;
  }
}

/** After credits were removed for another reason (an admin, a refund): rewards can't have more left than the wallet holds. */
export async function trimLots(tx: Tx, userId: string) {
  const [u, sum] = await Promise.all([
    tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true } }),
    tx.creditGrant.aggregate({ where: { userId, status: "ACTIVE" }, _sum: { remaining: true } }),
  ]);
  await useLots(tx, userId, (sum._sum.remaining ?? 0) - u.credits);
}

/** Removes what is left of one reward whose date has passed. */
export async function expireLot(tx: Tx, id: string) {
  const g = await tx.creditGrant.findUnique({ where: { id } });
  if (!g || g.status !== "ACTIVE" || !g.expiresAt || g.expiresAt > new Date()) return 0;
  const u = await tx.user.findUniqueOrThrow({ where: { id: g.userId }, select: { credits: true } });
  const gone = Math.max(0, Math.min(g.remaining, u.credits));
  await tx.creditGrant.update({ where: { id }, data: { status: "EXPIRED", remaining: 0 } });
  if (gone) await change(tx, g.userId, -gone, "EXPIRED", `Reward credits expired: ${gone}`, g.key);
  return gone;
}
