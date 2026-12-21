import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { HttpError } from "./http";
import { logActivity } from "./activity";
import { addPurchasedCredits } from "./credits";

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

function addInterval(from: Date, interval: string) {
  const d = new Date(from);
  if (interval === "YEARLY") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

/**
 * Idempotently marks a payment as paid and activates/extends the subscription.
 * Safe to call from both the checkout callback and the webhook.
 */
export async function markPaymentPaid(orderId: string, paymentId: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!payment) throw new HttpError(404, "Payment not found");
    const flipped = await tx.payment.updateMany({ where: { id: payment.id, status: { not: "PAID" } }, data: { status: "PAID", razorpayPaymentId: paymentId } });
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
    if (current && current.planId === payment.planId) {
      await tx.subscription.update({ where: { id: current.id }, data: { currentPeriodEnd: addInterval(current.currentPeriodEnd, payment.interval), interval: payment.interval, reminderSentAt: null } });
    } else {
      if (current) await tx.subscription.updateMany({ where: { userId: payment.userId, status: "ACTIVE" }, data: { status: "CANCELLED" } });
      await tx.subscription.create({ data: { userId: payment.userId, planId: payment.planId, status: "ACTIVE", interval: payment.interval, currentPeriodStart: now, currentPeriodEnd: addInterval(now, payment.interval) } });
      // new plan: its monthly credits are given on the next wallet read, not next month
      await tx.user.update({ where: { id: payment.userId }, data: { planCreditsPeriod: null } });
    }
    await tx.activityLog.create({ data: { userId: payment.userId, action: "payment.paid", entityType: "payment", entityId: payment.id, meta: { amountPaise: payment.amountPaise } } });
    return { alreadyProcessed: false, payment };
  });
}

export async function markPaymentFailed(orderId: string, reason: string) {
  const p = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!p || p.status === "PAID") return;
  await prisma.payment.update({ where: { id: p.id }, data: { status: "FAILED", failureReason: reason.slice(0, 300) } });
  await logActivity(p.userId, "payment.failed", "payment", p.id, { reason });
}
