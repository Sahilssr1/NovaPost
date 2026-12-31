import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "../db";
import { HttpError } from "../http";
import { getWallet } from "../credits";
import { getReferralConfig } from "./config";
import { useLots as spendLots } from "./lots";
import { givePremium } from "./premium";

/** Plan days for credits (off until an admin switches it on). Only credits from the wallet count, never the plan's own monthly ones. */
export async function buyPass(userId: string) {
  const { refer: { pass } } = await getReferralConfig();
  if (!pass.enabled) throw new HttpError(403, "This isn't available right now.");
  await getWallet(userId);
  return prisma.$transaction(async (tx) => {
    const plan = await tx.plan.findUnique({ where: { code: pass.planCode } });
    if (!plan) throw new HttpError(409, "This isn't available right now.");
    const got = await tx.user.updateMany({ where: { id: userId, credits: { gte: pass.credits } }, data: { credits: { decrement: pass.credits } } });
    if (!got.count) throw new HttpError(402, `You need ${pass.credits} credits for this.`, "NO_CREDITS");
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true, planCredits: true } });
    const key = `pass:${randomUUID()}`;
    await tx.creditTxn.create({ data: { userId, delta: -pass.credits, reason: "PASS", note: `${plan.name} for ${pass.days} days`, balance: u.credits + u.planCredits, ref: key } });
    await spendLots(tx, userId, pass.credits);
    await givePremium(tx, { key, userId, planCode: plan.code, days: pass.days, source: "PASS" });
    return { plan: plan.name, days: pass.days, credits: u.credits + u.planCredits };
  });
}
