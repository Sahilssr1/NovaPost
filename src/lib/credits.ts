import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { getEntitlements } from "./plans";
import { HttpError } from "./http";
import { tierRank, type Tier } from "./tiers";
import { indiaMonth } from "./india-time";
import { trimLots, useLots as spendLots } from "./referral/lots";

/**
 * Credits wallet.
 *
 * Two balances per user:
 *  - `credits`      bonus / purchased / admin-given / referral rewards. Never expire, except rewards when an admin sets a date
 *                   (CreditGrant rows, src/lib/referral/lots.ts, know how many reward credits are left).
 *  - `planCredits`  the paid plan's monthly allowance for `planCreditsPeriod` ("YYYY-MM").
 *                   Reset to the plan's `monthlyCredits` when a new month starts; spent first.
 *
 * Every change writes a CreditTxn row (the history users and admins see).
 */

export type CreditConfig = {
  signupBonus: number;
  standard: number; // normal PNG / JPG / PDF
  hd: number; // 2x size or larger
  premium: number; // design made from a Premium template
  exclusive: number; // Exclusive template
  corporate: number; // Corporate template
  transparent: number; // PNG with transparent background
  video: number;
  removeBg: number; // cutting the background out of a photo
  freeRedownloadHours: number; // same design + format + size again within this window is free
};

export const DEFAULT_CREDIT_CONFIG: CreditConfig = { signupBonus: 20, standard: 1, hd: 2, premium: 3, exclusive: 5, corporate: 8, transparent: 3, video: 5, removeBg: 2, freeRedownloadHours: 24 };

/** Credit price of a template tier (Essentials = the standard price). */
export const tierCost = (cfg: CreditConfig, t: Tier) => ({ ESSENTIALS: cfg.standard, PREMIUM: cfg.premium, EXCLUSIVE: cfg.exclusive, CORPORATE: cfg.corporate })[t];
const TIER_LABEL: Record<Tier, string> = { ESSENTIALS: "Standard download", PREMIUM: "Premium template", EXCLUSIVE: "Exclusive template", CORPORATE: "Corporate template" };

export async function getCreditConfig(): Promise<CreditConfig> {
  const row = await prisma.setting.findUnique({ where: { key: "credits" } });
  return { ...DEFAULT_CREDIT_CONFIG, ...((row?.value as Partial<CreditConfig>) ?? {}) };
}

export async function setCreditConfig(patch: Partial<CreditConfig>) {
  const next = { ...(await getCreditConfig()), ...patch };
  await prisma.setting.upsert({ where: { key: "credits" }, update: { value: next as Prisma.InputJsonValue }, create: { key: "credits", value: next as Prisma.InputJsonValue } });
  return next;
}

export type DownloadKind = { format: "PNG" | "JPG" | "PDF" | "MP4" | "WEBM"; scale: number; tier: Tier; transparent: boolean };
/** What the user's membership includes without the extra credit cost. */
export type Included = { tier: Tier; hdUpTo: number };

/** What one download costs, with the reason. When several apply, the highest single cost counts. */
export function downloadCost(cfg: CreditConfig, k: DownloadKind, inc: Included = { tier: "ESSENTIALS", hdUpTo: 1 }): { cost: number; label: string } {
  const options: { cost: number; label: string }[] = [{ cost: cfg.standard, label: "Standard download" }];
  const video = k.format === "MP4" || k.format === "WEBM";
  if (video) options.push({ cost: cfg.video, label: "Video download" });
  // members whose plan includes this tier / HD pay the standard price for them
  if (tierRank(k.tier) > tierRank(inc.tier)) options.push({ cost: tierCost(cfg, k.tier), label: TIER_LABEL[k.tier] });
  if (k.transparent && k.format === "PNG") options.push({ cost: cfg.transparent, label: "Transparent PNG" });
  if (k.scale >= 2 && !video && k.scale > inc.hdUpTo) options.push({ cost: cfg.hd, label: "HD download" });
  return options.reduce((a, b) => (b.cost > a.cost ? b : a));
}

/** Used until an admin sets "Download credits per month" on the plan. */
const DEFAULT_MONTHLY: Record<string, number> = { FREE: 0, LITE: 200, PLUS: 500, PRO: 1500, PREMIUM: 4000, STARTER: 100, AGENCY: 1000 };

export type Wallet = { credits: number; planCredits: number; total: number; monthlyCredits: number; planName: string; period: string };

/**
 * Brings the wallet up to date (welcome bonus, monthly plan allowance) and returns it.
 * Safe to call on every request; it only writes when something changes.
 */
export async function getWallet(userId: string): Promise<Wallet> {
  const [cfg, ent] = await Promise.all([getCreditConfig(), getEntitlements(userId)]);
  const set = (ent.limits as { monthlyCredits?: number }).monthlyCredits;
  const monthly = Math.max(0, Number(set ?? DEFAULT_MONTHLY[ent.planCode] ?? 0));
  const now = indiaMonth(); // plan credits renew at midnight in India on the 1st
  return prisma.$transaction(async (tx) => {
    let u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true, planCredits: true, planCreditsPeriod: true, creditsInitialised: true } });
    if (!u.creditsInitialised) {
      // updateMany with the flag in the filter makes the bonus one-time even under concurrent requests
      const r = await tx.user.updateMany({ where: { id: userId, creditsInitialised: false }, data: { creditsInitialised: true, credits: { increment: cfg.signupBonus } } });
      if (r.count && cfg.signupBonus > 0) {
        u = { ...u, credits: u.credits + cfg.signupBonus, creditsInitialised: true };
        await tx.creditTxn.create({ data: { userId, delta: cfg.signupBonus, reason: "SIGNUP_BONUS", note: "Welcome bonus", balance: u.credits + u.planCredits } });
      }
    }
    if (u.planCreditsPeriod !== now || (monthly === 0 && u.planCredits !== 0)) {
      // new month (or plan ended): plan credits reset to this month's allowance, unused ones lapse
      const r = await tx.user.updateMany({ where: { id: userId, planCreditsPeriod: u.planCreditsPeriod }, data: { planCredits: monthly, planCreditsPeriod: now } });
      if (r.count) {
        const lapsed = u.planCredits;
        u = { ...u, planCredits: monthly, planCreditsPeriod: now };
        if (monthly > 0 || lapsed > 0) {
          await tx.creditTxn.create({ data: { userId, delta: monthly - lapsed, reason: "MONTHLY", note: monthly > 0 ? `${ent.planName} plan: ${monthly} credits for ${now}` : "Plan credits ended", balance: u.credits + u.planCredits } });
        }
      }
    }
    return { credits: u.credits, planCredits: u.planCredits, total: u.credits + u.planCredits, monthlyCredits: monthly, planName: ent.planName, period: now };
  });
}

/**
 * Charges `cost` credits (plan credits first) together with what they pay for: `record` saves that in the same transaction.
 * Throws 402 NO_CREDITS when the balance is too low; nothing is charged or saved then.
 */
export async function chargeCredits<T extends { ref?: string; downloadId?: string }>(
  userId: string,
  cost: number,
  why: { what: string; reason: "DOWNLOAD" | "REMOVE_BG"; note: string },
  record: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  await getWallet(userId);
  return prisma.$transaction(async (tx) => {
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true, planCredits: true } });
    if (u.credits + u.planCredits < cost) {
      throw new HttpError(402, `${why.what} needs ${cost} credit${cost === 1 ? "" : "s"} and you have ${u.credits + u.planCredits}.`, "NO_CREDITS");
    }
    const fromPlan = Math.min(u.planCredits, cost);
    const fromWallet = cost - fromPlan;
    // the balance conditions guard against two requests spending the same credits
    const r = await tx.user.updateMany({
      where: { id: userId, planCredits: { gte: fromPlan }, credits: { gte: fromWallet } },
      data: { planCredits: { decrement: fromPlan }, credits: { decrement: fromWallet } },
    });
    if (!r.count) throw new HttpError(409, "Your balance just changed. Please try again.", "CREDITS_CHANGED");
    await spendLots(tx, userId, fromWallet);
    const d = await record(tx);
    const balance = u.credits + u.planCredits - cost;
    if (cost > 0) await tx.creditTxn.create({ data: { userId, delta: -cost, reason: why.reason, note: why.note, downloadId: d.downloadId, ref: d.ref, balance } });
    return { ...d, balance, fromPlan, fromWallet };
  });
}

/** Charges a download and records it. */
export const chargeDownload = (userId: string, cost: number, label: string, record: (tx: Prisma.TransactionClient) => Promise<{ id: string }>) =>
  chargeCredits(userId, cost, { what: "This download", reason: "DOWNLOAD", note: label }, async (tx) => ({ downloadId: (await record(tx)).id }));

/** Admin adjustment (+ or -). Removing never takes the bonus/purchased balance below zero. */
export async function adjustCredits(userId: string, delta: number, note: string, actorId: string) {
  await getWallet(userId);
  return prisma.$transaction(async (tx) => {
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true, planCredits: true } });
    const next = Math.max(0, u.credits + delta);
    const applied = next - u.credits;
    await tx.user.update({ where: { id: userId }, data: { credits: next } });
    if (applied < 0) await trimLots(tx, userId);
    if (applied !== 0) await tx.creditTxn.create({ data: { userId, delta: applied, reason: "ADMIN", note, actorId, balance: next + u.planCredits } });
    return { credits: next, planCredits: u.planCredits, total: next + u.planCredits, applied };
  });
}

/** Takes the credits of a refunded recharge back, as far as they are still there (inside the refund transaction). */
export async function takeBackCredits(tx: Prisma.TransactionClient, userId: string, credits: number) {
  const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credits: true, planCredits: true } });
  const taken = Math.max(0, Math.min(credits, u.credits));
  if (!taken) return 0;
  await tx.user.update({ where: { id: userId }, data: { credits: { decrement: taken } } });
  await trimLots(tx, userId);
  await tx.creditTxn.create({ data: { userId, delta: -taken, reason: "REFUND", note: `Refund: ${taken} credits`, balance: u.credits + u.planCredits - taken } });
  return taken;
}

/** Adds bought credits (inside the payment transaction). */
export async function addPurchasedCredits(tx: Prisma.TransactionClient, userId: string, credits: number, note: string) {
  const u = await tx.user.update({ where: { id: userId }, data: { credits: { increment: credits } }, select: { credits: true, planCredits: true } });
  await tx.creditTxn.create({ data: { userId, delta: credits, reason: "RECHARGE", note, balance: u.credits + u.planCredits } });
}
