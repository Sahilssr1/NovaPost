import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { HttpError } from "./http";
import { logActivity } from "./activity";
import { addPurchasedCredits, takeBackCredits } from "./credits";
import { addInterval, subtractInterval } from "./plan-dates";
import { formatINR } from "./plans";
import { mailTeam } from "./creators";
import { ensureInvoice } from "./invoice";
import { onChange, onPartRefund, onRefund, type ReversalReason } from "./referral/engine";
import { requeuePremium, shiftPremium } from "./referral/premium";

/**
 * Razorpay integration (Orders API + Checkout). Orders are created server-side
 * with the amount read from the database; payment success is only accepted
 * after HMAC signature verification (checkout callback) or a verified webhook.
 */

export const razorpayConfigured = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

function assertConfigured() {
  if (!razorpayConfigured()) throw new HttpError(503, "Payments aren't configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env.", "PAYMENTS_DISABLED");
}

export async function createRazorpayOrder(input: { amountPaise: number; currency: string; receipt: string; notes: Record<string, string> }) {
  assertConfigured();
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt, notes: input.notes }),
    signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { description?: string } };
  if (!res.ok || !json.id) throw new HttpError(502, `Couldn't start the payment: ${json.error?.description ?? res.status}`);
  return json.id;
}

function safeEqualHex(a: string, b: string) {
  const ba = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string) {
  assertConfigured();
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

/**
 * Idempotently marks a payment as paid and activates/extends the subscription.
 * Safe to call from both the checkout callback and the webhook.
 */
export async function markPaymentPaid(orderId: string, paymentId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!payment) throw new HttpError(404, "Payment not found");
    const flipped = await tx.payment.updateMany({ where: { id: payment.id, status: { notIn: ["PAID", "REFUNDED"] } }, data: { status: "PAID", razorpayPaymentId: paymentId, paidAt: new Date() } });
    if (flipped.count === 0) return { alreadyProcessed: true, payment };

    if (payment.packId) {
      // credit recharge: add the credits, no subscription change
      await addPurchasedCredits(tx, payment.userId, payment.credits, `Recharge: ${payment.credits} credits`);
      await tx.activityLog.create({ data: { userId: payment.userId, action: "payment.paid", entityType: "payment", entityId: payment.id, meta: { amountPaise: payment.amountPaise, credits: payment.credits } } });
      return { alreadyProcessed: false, payment };
    }
    if (!payment.planId) throw new HttpError(500, "Payment has no plan or pack");

    const now = new Date();
    const current = await tx.subscription.findFirst({ where: { userId: payment.userId, status: "ACTIVE", currentPeriodEnd: { gt: now } }, orderBy: { currentPeriodEnd: "desc" } });
    const start = current && current.planId === payment.planId ? current.currentPeriodEnd : now;
    await tx.payment.update({ where: { id: payment.id }, data: { periodStart: start, periodEnd: addInterval(start, payment.interval) } });
    if (current && current.planId === payment.planId) {
      await tx.subscription.update({ where: { id: current.id }, data: { currentPeriodEnd: addInterval(current.currentPeriodEnd, payment.interval), interval: payment.interval, reminderSentAt: null, source: "PAID" } });
    } else {
      if (current) await requeuePremium(tx, payment.userId); // reward days that weren't used yet wait until this plan ends
      if (current) await tx.subscription.updateMany({ where: { userId: payment.userId, status: "ACTIVE" }, data: { status: "CANCELLED" } });
      await tx.subscription.create({ data: { userId: payment.userId, planId: payment.planId, status: "ACTIVE", interval: payment.interval, currentPeriodStart: now, currentPeriodEnd: addInterval(now, payment.interval) } });
      // new plan: its monthly credits are given on the next wallet read, not next month
      await tx.user.update({ where: { id: payment.userId }, data: { planCreditsPeriod: null } });
    }
    await tx.activityLog.create({ data: { userId: payment.userId, action: "payment.paid", entityType: "payment", entityId: payment.id, meta: { amountPaise: payment.amountPaise } } });
    return { alreadyProcessed: false, payment };
  });
  // after the payment is safely saved: a problem with the invoice must never undo it (it is made later, when it is opened)
  await ensureInvoice(result.payment.id).catch((e) => console.error("[invoice] not made yet:", (e as Error).message));
  void onChange(result.payment.userId); // invite rewards and commission, in the background; the hourly job repeats what is missed
  return result;
}

export async function markPaymentFailed(orderId: string, reason: string) {
  const p = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!p || p.status === "PAID" || p.status === "REFUNDED") return;
  await prisma.payment.update({ where: { id: p.id }, data: { status: "FAILED", failureReason: reason.slice(0, 300) } });
  await logActivity(p.userId, "payment.failed", "payment", p.id, { reason });
}

/** Credits an admin already took back with earlier part refunds of this payment (src/lib/refund.ts writes them in the log). */
export async function creditsAlreadyTaken(tx: Prisma.TransactionClient, paymentId: string) {
  const logs = await tx.activityLog.findMany({ where: { action: "admin.payment.refund", entityType: "payment", entityId: paymentId }, select: { meta: true } });
  return logs.reduce((n, l) => n + (Number((l.meta as { creditsTaken?: number } | null)?.creditsTaken) || 0), 0);
}

/**
 * A refund made in the Razorpay dashboard (webhook `refund.processed`) or by an admin (src/lib/refund.ts). A full refund takes back what the payment gave:
 * the credits that are still there, or the paid month/year. For a partial refund the team decides, so it only gets an email.
 * Safe to call more than once for the same payment.
 */
export async function markPaymentRefunded(p: { id: string; order_id?: string | null; amount: number; amount_refunded?: number }, reason: ReversalReason = "REFUND") {
  const payment = await prisma.payment.findFirst({ where: { OR: [{ razorpayPaymentId: p.id }, ...(p.order_id ? [{ razorpayOrderId: p.order_id }] : [])] } });
  if (!payment) return { ignored: true };
  if (payment.status === "REFUNDED") {
    await onRefund(payment.id, reason); // does nothing when it was already worked through
    return { ignored: true };
  }
  const refunded = p.amount_refunded ?? 0;
  if (refunded < payment.amountPaise) {
    await logActivity(payment.userId, "payment.refund.partial", "payment", payment.id, { refundedPaise: refunded });
    await onPartRefund(payment.id, refunded);
    await mailTeam("Part of a payment was refunded", "Part of a payment was refunded", [`Payment ${p.id}: ${formatINR(refunded)} of ${formatINR(payment.amountPaise)} was refunded.`, "If you made it with the Refund button, the credits you chose are already taken back. If you made it in Razorpay, the customer still has everything: change their credits or plan yourself if needed."], "Admin → Users");
    return { partial: true };
  }
  const taken = await prisma.$transaction(async (tx) => {
    const flipped = await tx.payment.updateMany({ where: { id: payment.id, status: "PAID" }, data: { status: "REFUNDED" } });
    if (!flipped.count) {
      // it never counted as paid here, so there is nothing to take back; it must not be counted later either
      await tx.payment.updateMany({ where: { id: payment.id }, data: { status: "REFUNDED", razorpayPaymentId: p.id } });
      return null;
    }
    let what: string;
    if (payment.packId) {
      const due = Math.max(0, payment.credits - (await creditsAlreadyTaken(tx, payment.id)));
      const n = await takeBackCredits(tx, payment.userId, due);
      what = n === due ? `${n} credits were taken back.` : `${n} of ${due} credits were taken back; the rest was already used.`;
    } else {
      const now = new Date();
      const sub = await tx.subscription.findFirst({ where: { userId: payment.userId, planId: payment.planId ?? "", status: "ACTIVE", currentPeriodEnd: { gt: now } }, orderBy: { currentPeriodEnd: "desc" } });
      if (!sub) what = "The plan had already ended.";
      else {
        const end = subtractInterval(sub.currentPeriodEnd, payment.interval);
        // the only paid period: months differ in length, so a few days either way still mean "the start"
        const over = end <= now || end.getTime() - sub.currentPeriodStart.getTime() < 5 * 86_400_000;
        if (over) await requeuePremium(tx, payment.userId);
        else await shiftPremium(tx, sub.id, payment.periodEnd ?? sub.currentPeriodStart, sub.currentPeriodEnd.getTime() - end.getTime());
        await tx.subscription.update({ where: { id: sub.id }, data: over ? { status: "CANCELLED" } : { currentPeriodEnd: end } });
        if (over) await tx.user.update({ where: { id: payment.userId }, data: { planCreditsPeriod: null } }); // the plan's credits go with the next wallet read
        what = over ? "The plan was ended." : "The plan was shortened by the refunded period.";
      }
    }
    await tx.activityLog.create({ data: { userId: payment.userId, action: "payment.refunded", entityType: "payment", entityId: payment.id, meta: { amountPaise: payment.amountPaise } } });
    return what;
  });
  await onRefund(payment.id, reason);
  await onChange(payment.userId);
  if (taken)
    await mailTeam(reason === "CHARGEBACK" ? "A payment dispute was lost" : "A payment was refunded", reason === "CHARGEBACK" ? "A payment dispute was lost" : "A payment was refunded", [`Payment ${p.id}: ${formatINR(payment.amountPaise)} ${reason === "CHARGEBACK" ? "went back to the customer through their bank" : "was refunded in full"}. ${taken}`, "If this customer downloaded creators' designs, use “Refunded a customer?” so the creators aren't paid for them."], "Admin → Creator payouts");
  return { refunded: true };
}
