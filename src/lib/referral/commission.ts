import "server-only";
import type { Commission, Payment, Prisma, Referral } from "@prisma/client";
import { indiaMonthStart } from "../india-time";
import { commissionBase, commissionOf, levelAt, type ReferralConfig } from "./rules";

/**
 * Money of the affiliate and ambassador programmes. Every amount is worked out here, on the server, from the payment in the database.
 *
 * Life of a row: PENDING (refund time still running) → APPROVED (can be withdrawn) → PAID (part of a paid withdrawal).
 * REVERSED: taken back before it was paid. When it was already paid, the row stays and a CLAWBACK row lowers the balance.
 * A SALE counts for levels, targets and reports as long as `reversedAt` is empty.
 */
type Tx = Prisma.TransactionClient;
const DAY = 86_400_000;
export const VALID_SALE = { kind: "SALE", reversedAt: null } satisfies Prisma.CommissionWhereInput;
export const OPEN_WITHDRAWAL = ["PENDING", "UNDER_REVIEW", "APPROVED"];

const audit = (tx: Tx, action: string, entityId: string, meta: Prisma.InputJsonValue, userId: string | null = null, entityType = "commission") => tx.activityLog.create({ data: { userId, action, entityType, entityId, meta } });
export { audit };

/** Payments that still count: paid, and not refunded, charged back or cancelled. `paise` is what is left after part refunds. */
export async function validPayments(tx: Tx, userId: string): Promise<(Payment & { paise: number })[]> {
  const list = await tx.payment.findMany({ where: { userId, status: "PAID" }, orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }] });
  const gone = await tx.reversal.findMany({ where: { paymentId: { in: list.map((p) => p.id) } }, select: { key: true, paymentId: true } });
  return list.flatMap((p) => {
    const keys = gone.filter((g) => g.paymentId === p.id).map((g) => g.key);
    if (keys.some((k) => k.startsWith("full:"))) return [];
    const back = Math.max(0, ...keys.map((k) => Number(k.split(":")[2]) || 0));
    return [{ ...p, paise: p.amountPaise - back }];
  });
}

/** Adds the commission of every counting plan payment of this customer that has none yet. */
export async function addCommissions(tx: Tx, cfg: ReferralConfig, r: Referral): Promise<Commission[]> {
  if (r.program === "REFER" || r.review === "BLOCKED" || r.status === "BLOCKED") return [];
  const profile = await tx.partnerProfile.findUnique({ where: { userId_program: { userId: r.referrerId, program: r.program } } });
  if (!profile || (profile.status !== "APPROVED" && profile.status !== "SUSPENDED")) return [];
  const payments = (await validPayments(tx, r.referredId)).filter((p) => p.planId && p.paise > 0);
  const out: Commission[] = [];
  for (const p of payments) {
    const key = `sale:${p.id}`;
    if (await tx.commission.findUnique({ where: { key } })) continue;
    const paidAt = p.paidAt ?? p.createdAt;
    const earlier = await tx.commission.findMany({ where: { ...VALID_SALE, profileId: profile.id, referralId: r.id }, orderBy: { createdAt: "asc" } });
    if (earlier.length) {
      const until = new Date(earlier[0].createdAt);
      until.setMonth(until.getMonth() + cfg.commission.renewalMonths);
      if (cfg.commission.renewalMonths === 0 || paidAt > until) continue; // renewals don't earn, or not any more
    }
    // this customer's place in the line decides the level
    const customers = await tx.commission.findMany({ where: { ...VALID_SALE, profileId: profile.id, referralId: { not: r.id } }, distinct: ["referralId"], select: { id: true } });
    const nth = customers.length + 1;
    const level = r.program === "AFFILIATE" ? levelAt(cfg.affiliate.levels, nth) : null;
    const rateBps = profile.customRateBps ?? level?.rateBps ?? cfg.ambassador.rateBps;
    const basePaise = commissionBase(p.paise, cfg.commission.exGst);
    const plan = await tx.plan.findUnique({ where: { id: p.planId! }, select: { name: true } });
    const approveAt = new Date(paidAt.getTime() + cfg.commission.holdDays * DAY);
    const row = await tx.commission.create({
      data: { key, profileId: profile.id, kind: "SALE", referralId: r.id, paymentId: p.id, planName: plan ? `${plan.name} (${p.interval === "YEARLY" ? "yearly" : "monthly"})` : null, grossPaise: p.paise, basePaise, rateBps, level: level?.name ?? null, amountPaise: commissionOf(basePaise, rateBps), approveAt, createdAt: paidAt },
    });
    await audit(tx, "referral.commission", row.id, { paymentId: p.id, amountPaise: row.amountPaise, rateBps, level: level?.name ?? null }, profile.userId);
    out.push(row);
    if (level && cfg.affiliate.levelPolicy === "ALL" && profile.customRateBps === null) await topUp(tx, profile.id, rateBps, level.name);
  }
  return out;
}

/** With "all sales" as the level rule: earlier sales get the difference to the new, higher rate. */
async function topUp(tx: Tx, profileId: string, rateBps: number, level: string) {
  const sales = await tx.commission.findMany({ where: { ...VALID_SALE, profileId, rateBps: { lt: rateBps } } });
  for (const s of sales) {
    const key = `level:${s.id}:${rateBps}`;
    if (await tx.commission.findUnique({ where: { key } })) continue;
    const rest = await tx.commission.findMany({ where: { parentId: s.id, reversedAt: null, kind: { in: ["LEVEL", "ADJUSTMENT"] } } });
    const base = s.basePaise + rest.filter((x) => x.kind === "ADJUSTMENT").reduce((n, x) => n + x.basePaise, 0);
    const amountPaise = commissionOf(base, rateBps) - s.amountPaise - rest.reduce((n, x) => n + x.amountPaise, 0);
    if (amountPaise <= 0) continue;
    await tx.commission.create({ data: { key, profileId, kind: "LEVEL", referralId: s.referralId, paymentId: s.paymentId, parentId: s.id, planName: s.planName, rateBps, level, amountPaise, approveAt: s.approveAt > new Date() ? s.approveAt : new Date(), note: `New level ${level}` } });
  }
}

/* ---------- reversing ---------- */

/** Works out the amount of an open withdrawal again after a row left it. Nothing left → it is closed. */
async function recount(tx: Tx, withdrawalId: string, why: string) {
  const w = await tx.withdrawal.findUnique({ where: { id: withdrawalId } });
  if (!w || !OPEN_WITHDRAWAL.includes(w.status)) return;
  const sum = (await tx.commission.aggregate({ where: { withdrawalId }, _sum: { amountPaise: true } }))._sum.amountPaise ?? 0;
  const history = [...(w.history as Prisma.JsonArray), { at: new Date().toISOString(), status: sum > 0 ? w.status : "REJECTED", by: "system", note: why }];
  if (sum > 0) await tx.withdrawal.update({ where: { id: w.id }, data: { amountPaise: sum, history } });
  else {
    await tx.commission.updateMany({ where: { withdrawalId }, data: { withdrawalId: null } });
    await tx.withdrawal.update({ where: { id: w.id }, data: { status: "REJECTED", openKey: null, remarks: why, decidedAt: new Date(), history } });
  }
}

/** Takes back all commission of one payment. Returns how much. */
export async function reverseCommissions(tx: Tx, where: { paymentId: string } | { referralId: string }, reason: string): Promise<number> {
  const rows = await tx.commission.findMany({ where: { ...where, reversedAt: null, kind: { in: ["SALE", "LEVEL", "ADJUSTMENT"] } } });
  if (!rows.length) return 0;
  const now = new Date();
  const open = rows.filter((r) => r.status !== "PAID");
  const paid = rows.filter((r) => r.status === "PAID");
  await tx.commission.updateMany({ where: { id: { in: open.map((r) => r.id) } }, data: { status: "REVERSED", reversedAt: now, reverseReason: reason, withdrawalId: null, holdReason: null } });
  for (const id of new Set(open.map((r) => r.withdrawalId))) if (id) await recount(tx, id, `A payment was taken back (${reason.toLowerCase().replace("_", " ")}), so the amount changed.`);
  // already paid out: it comes off the next withdrawals
  for (const paymentId of new Set(paid.map((r) => r.paymentId))) {
    const mine = paid.filter((r) => r.paymentId === paymentId);
    const sum = mine.reduce((n, r) => n + r.amountPaise, 0);
    const sale = mine.find((r) => r.kind === "SALE") ?? mine[0];
    if (sum > 0) await tx.commission.create({ data: { key: `clawback:${paymentId}`, profileId: sale.profileId, kind: "CLAWBACK", referralId: sale.referralId, paymentId, parentId: sale.id, planName: sale.planName, amountPaise: -sum, status: "APPROVED", approveAt: now, approvedAt: now, note: reason } });
  }
  await tx.commission.updateMany({ where: { id: { in: paid.map((r) => r.id) } }, data: { reversedAt: now, reverseReason: reason } });
  return rows.reduce((n, r) => n + r.amountPaise, 0);
}

/** An admin cleared an invite that was blocked before: its commission waits for approval again, or the claw-back is dropped. */
export async function restoreAfterFraud(tx: Tx, referralId: string) {
  const rows = await tx.commission.findMany({ where: { referralId, reverseReason: "FRAUD" } });
  for (const paymentId of new Set(rows.map((r) => r.paymentId))) {
    if (!paymentId || !(await tx.payment.count({ where: { id: paymentId, status: "PAID" } }))) continue;
    const mine = rows.filter((r) => r.paymentId === paymentId);
    const claw = await tx.commission.findUnique({ where: { key: `clawback:${paymentId}` } });
    if (claw && (claw.status !== "APPROVED" || claw.withdrawalId)) continue; // already settled with a payout; an admin can add an amount by hand
    if (claw) await tx.commission.delete({ where: { id: claw.id } });
    for (const r of mine) await tx.commission.update({ where: { id: r.id }, data: { reversedAt: null, reverseReason: null, ...(r.status === "REVERSED" ? { status: "PENDING", approvedAt: null } : {}) } });
  }
}

/** Part of a payment was refunded: the commission goes down in the same proportion. */
export async function reducePartly(tx: Tx, cfg: ReferralConfig, payment: Payment, refundedPaise: number): Promise<number> {
  const sale = await tx.commission.findUnique({ where: { key: `sale:${payment.id}` } });
  if (!sale || sale.reversedAt) return 0;
  const rest = await tx.commission.findMany({ where: { parentId: sale.id, reversedAt: null, kind: { in: ["LEVEL", "ADJUSTMENT"] } } });
  const rate = Math.max(sale.rateBps, ...rest.filter((x) => x.kind === "LEVEL").map((x) => x.rateBps));
  const cut = rest.filter((x) => x.kind === "ADJUSTMENT");
  const base = commissionBase(payment.amountPaise - refundedPaise, cfg.commission.exGst);
  const have = sale.amountPaise + rest.reduce((n, x) => n + x.amountPaise, 0);
  const amountPaise = commissionOf(base, rate) - have;
  if (amountPaise >= 0) return 0;
  const inOpen = sale.status === "APPROVED" && sale.withdrawalId;
  const now = new Date();
  const pending = sale.status === "PENDING";
  await tx.commission.create({
    data: {
      key: `adjust:${payment.id}:${refundedPaise}`, profileId: sale.profileId, kind: "ADJUSTMENT", referralId: sale.referralId, paymentId: payment.id, parentId: sale.id, planName: sale.planName,
      grossPaise: payment.amountPaise - refundedPaise - sale.grossPaise - cut.reduce((n, x) => n + x.grossPaise, 0),
      basePaise: base - sale.basePaise - cut.reduce((n, x) => n + x.basePaise, 0),
      rateBps: rate, amountPaise, status: pending ? "PENDING" : "APPROVED", approveAt: sale.approveAt, approvedAt: pending ? null : now, holdReason: sale.holdReason, note: "PARTIAL_REFUND", withdrawalId: inOpen ? sale.withdrawalId : null,
    },
  });
  if (inOpen) await recount(tx, sale.withdrawalId!, "Part of a payment was refunded, so the amount changed.");
  return -amountPaise;
}

/** A payment dispute was opened: its commission waits (and leaves an open withdrawal). `on: false` lets it go on. */
export async function holdForDispute(tx: Tx, paymentId: string, on: boolean) {
  if (!on) return void (await tx.commission.updateMany({ where: { paymentId, holdReason: "DISPUTE" }, data: { holdReason: null } }));
  const rows = await tx.commission.findMany({ where: { paymentId, status: { in: ["PENDING", "APPROVED"] } } });
  await tx.commission.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { holdReason: "DISPUTE", withdrawalId: null } });
  for (const id of new Set(rows.map((r) => r.withdrawalId))) if (id) await recount(tx, id, "A payment is disputed, so the amount changed.");
}

/* ---------- targets ---------- */

/** The India month "YYYY-MM" as a time range. */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  const mid = Date.UTC(y, m - 1, 15);
  return { from: indiaMonthStart(0, mid), to: indiaMonthStart(1, mid) };
}

/** What a partner reached in a month: customers with a counting sale, or their payments after refunds. */
export async function targetProgress(tx: Tx, profileId: string, month: string, metric: string): Promise<number> {
  const { from, to } = monthRange(month);
  const sales = await tx.commission.findMany({ where: { ...VALID_SALE, profileId, createdAt: { gte: from, lt: to } }, select: { id: true, referralId: true, grossPaise: true } });
  if (metric === "SALES") return new Set(sales.map((s) => s.referralId)).size;
  const cuts = await tx.commission.aggregate({ where: { parentId: { in: sales.map((s) => s.id) }, kind: "ADJUSTMENT", reversedAt: null }, _sum: { grossPaise: true } });
  return sales.reduce((n, s) => n + s.grossPaise, 0) + (cuts._sum.grossPaise ?? 0);
}

/** Adds the incentive of a target that was reached, and drops it again when refunds bring it below the target before it is approved. */
export async function checkTargets(tx: Tx, cfg: ReferralConfig, profileId: string) {
  const targets = await tx.partnerTarget.findMany({ where: { profileId } });
  for (const t of targets) {
    const key = `incentive:${t.id}`;
    const row = await tx.commission.findUnique({ where: { key } });
    if (row && (row.status === "APPROVED" || row.status === "PAID")) continue;
    const met = t.incentivePaise > 0 && (await targetProgress(tx, profileId, t.month, t.metric)) >= t.target;
    if (met && !row) {
      const approveAt = new Date(monthRange(t.month).to.getTime() + cfg.commission.holdDays * DAY);
      await tx.commission.create({ data: { key, profileId, kind: "INCENTIVE", amountPaise: t.incentivePaise, approveAt, note: t.month } });
    } else if (met && row?.status === "REVERSED") await tx.commission.update({ where: { key }, data: { status: "PENDING", reversedAt: null, reverseReason: null, amountPaise: t.incentivePaise } });
    else if (!met && row?.status === "PENDING") await tx.commission.update({ where: { key }, data: { status: "REVERSED", reversedAt: new Date(), reverseReason: "TARGET_NOT_REACHED" } });
    else if (met && row?.status === "PENDING" && row.amountPaise !== t.incentivePaise) await tx.commission.update({ where: { key }, data: { amountPaise: t.incentivePaise } });
  }
}

/* ---------- approval ---------- */

/** Why a pending row can't be approved now; null = it can. */
export async function approvalBlock(tx: Tx, c: Commission): Promise<string | null> {
  if (c.status !== "PENDING") return "This amount isn't pending any more.";
  if (c.holdReason) return "The payment is disputed. Wait until the dispute is closed.";
  const profile = await tx.partnerProfile.findUniqueOrThrow({ where: { id: c.profileId }, select: { status: true, user: { select: { status: true } } } });
  if (profile.status !== "APPROVED" || profile.user.status !== "ACTIVE") return "This partner is suspended.";
  if (c.referralId) {
    const r = await tx.referral.findUnique({ where: { id: c.referralId }, select: { review: true } });
    if (r && r.review !== "NONE" && r.review !== "CLEARED") return "This customer is waiting for the fraud check.";
  }
  if (c.paymentId && !(await tx.payment.count({ where: { id: c.paymentId, status: "PAID" } }))) return "The payment isn't paid any more.";
  return null;
}

/** Approves one pending amount together with the changes that belong to it. */
export async function approve(tx: Tx, c: Commission) {
  const now = new Date();
  await tx.commission.updateMany({ where: { status: "PENDING", OR: [{ id: c.id }, { parentId: c.id, kind: "ADJUSTMENT" }] }, data: { status: "APPROVED", approvedAt: now } });
}
