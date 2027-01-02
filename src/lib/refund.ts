import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { HttpError } from "./http";
import { withLock } from "./lock";
import { logActivity } from "./activity";
import { takeBackCredits } from "./credits";
import { emailLayout, escapeHtml, sendMail } from "./mail";
import { formatINR } from "./plans";
import { creditsAlreadyTaken, markPaymentRefunded, razorpayConfigured } from "./razorpay";

/**
 * Refunds made by an admin (Admin → Subscriptions → Payments). Razorpay is asked first and always decides how much is
 * left, so a refund made in its dashboard counts too. What the payment gave is only taken back once the money is on its way.
 */

type RzpPayment = { id: string; order_id: string | null; amount: number; amount_refunded?: number; status: string };
type RzpRefund = { id: string; amount: number; status: string };

/** No clear answer: the refund may or may not have been made. */
class NoAnswer extends Error {}

async function razorpay<T>(path: string, init?: { body: unknown; key: string }): Promise<T> {
  if (!razorpayConfigured()) throw new HttpError(503, "Payments aren't set up on this server.", "PAYMENTS_DISABLED");
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  let res: Response;
  try {
    res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: init ? "POST" : "GET",
      headers: { Authorization: `Basic ${auth}`, ...(init ? { "Content-Type": "application/json", "X-Refund-Idempotency": init.key } : {}) },
      body: init ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new NoAnswer();
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: { description?: string } }) | null;
  if (res.status >= 500 || (res.ok && !json)) throw new NoAnswer();
  if (!res.ok) throw new HttpError(502, `Razorpay said: ${json?.error?.description ?? res.status}`);
  return json as T;
}

async function load(paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { plan: { select: { name: true } }, user: { select: { id: true, name: true, email: true, credits: true, planCredits: true } } } });
  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.status === "REFUNDED") throw new HttpError(409, "This payment is already refunded.");
  if (payment.status !== "PAID" || !payment.razorpayPaymentId) throw new HttpError(409, "Only a paid Razorpay payment can be refunded.");
  const rzp = await razorpay<RzpPayment>(`/payments/${encodeURIComponent(payment.razorpayPaymentId)}`).catch((e) => {
    throw e instanceof NoAnswer ? new HttpError(502, "Razorpay didn't answer. Nothing was refunded. Please try again in a minute.") : e;
  });
  // the same Razorpay account may serve another website: never touch a payment that isn't exactly this one
  if (rzp.order_id !== payment.razorpayOrderId || rzp.amount !== payment.amountPaise) throw new HttpError(409, "This payment doesn't match the one in Razorpay, so it can't be refunded here.");
  return { payment, refunded: rzp.amount_refunded ?? 0 };
}

/** What the admin should know before refunding. */
export async function refundInfo(paymentId: string) {
  const { payment: p, refunded } = await load(paymentId);
  const paidAt = p.paidAt ?? p.createdAt;
  const [used, taken] = await Promise.all([
    prisma.creditTxn.aggregate({ where: { userId: p.userId, reason: { in: ["DOWNLOAD", "REMOVE_BG"] }, createdAt: { gte: paidAt } }, _sum: { delta: true } }),
    creditsAlreadyTaken(prisma, p.id),
  ]);
  return {
    name: p.user.name,
    email: p.user.email,
    what: p.plan ? `${p.plan.name} (${p.interval.toLowerCase()})` : `${p.credits} credits`,
    amountPaise: p.amountPaise,
    refundedPaise: refunded,
    days: Math.floor((Date.now() - paidAt.getTime()) / 86_400_000),
    creditsUsed: Math.max(0, -(used._sum.delta ?? 0)),
    creditsLeft: p.user.credits,
    // credits this payment gave that can still be taken back; 0 for a plan
    creditsBack: p.packId ? Math.max(0, p.credits - taken) : 0,
    isPlan: !p.packId,
  };
}

export async function refundPayment(
  admin: { id: string },
  b: { paymentId: string; amountPaise: number; refundedBefore: number; credits: number; reason: string; key: string },
) {
  return withLock(`refund:${b.paymentId}`, async () => {
    const { payment: p, refunded } = await load(b.paymentId);
    // the box was opened before another refund was made (second click, second tab, the Razorpay dashboard)
    if (refunded !== b.refundedBefore) throw new HttpError(409, "A refund was already made for this payment. Check the new amounts before you refund more.", "REFUND_CHANGED");
    const left = p.amountPaise - refunded;
    if (b.amountPaise > left) throw new HttpError(400, `Only ${formatINR(left)} is left to refund.`);

    let r: RzpRefund;
    try {
      r = await razorpay<RzpRefund>(`/payments/${encodeURIComponent(p.razorpayPaymentId!)}/refund`, { key: b.key, body: { amount: b.amountPaise, speed: "normal", notes: { source: "admin" } } });
    } catch (e) {
      if (!(e instanceof NoAnswer)) {
        // refunds are paid from the Razorpay balance; when it is too low Razorpay only says "invalid request sent"
        const { balance } = await razorpay<{ balance?: number }>("/balance").catch(() => ({ balance: undefined }));
        if (typeof balance === "number" && balance < b.amountPaise) throw new HttpError(409, `Your Razorpay balance is ${formatINR(balance)}, less than this refund. Nothing was refunded. Add money to the balance in the Razorpay dashboard, or wait for new payments, then try again.`, "LOW_BALANCE");
        throw e;
      }
      await logActivity(admin.id, "admin.payment.refund.unsure", "payment", p.id, { amountPaise: b.amountPaise, reason: b.reason });
      throw new HttpError(502, "Razorpay didn't answer, so the refund may or may not have been made. Close this box, wait a minute and open it again: it shows what was refunded.", "REFUND_UNSURE");
    }
    if (r.status === "failed") throw new HttpError(502, "Razorpay couldn't make this refund. Nothing was taken back from the customer.");

    const full = refunded + b.amountPaise >= p.amountPaise;
    const pending = r.status !== "processed";
    const meta = { refundId: r.id, amountPaise: b.amountPaise, full, reason: b.reason };
    let creditsTaken = 0;
    if (full) {
      await logActivity(admin.id, "admin.payment.refund", "payment", p.id, meta);
      // still pending: the `refund.processed` webhook finishes it
      if (!pending) await markPaymentRefunded({ id: p.razorpayPaymentId!, order_id: p.razorpayOrderId, amount: p.amountPaise, amount_refunded: p.amountPaise });
    } else {
      creditsTaken = await prisma.$transaction(async (tx) => {
        const max = p.packId ? Math.max(0, p.credits - (await creditsAlreadyTaken(tx, p.id))) : 0;
        const n = await takeBackCredits(tx, p.userId, Math.min(b.credits, max));
        await tx.activityLog.create({ data: { userId: admin.id, action: "admin.payment.refund", entityType: "payment", entityId: p.id, meta: { ...meta, creditsTaken: n } as Prisma.InputJsonValue } });
        return n;
      });
    }
    const mailed = await mailRefund(p.user, { amount: formatINR(b.amountPaise), what: p.plan ? `${p.plan.name} plan` : `${p.credits} credits`, full, isPlan: !p.packId, refundId: r.id, creditsTaken }).catch(() => false);
    return { full, pending, creditsTaken, mailed };
  });
}

async function mailRefund(to: { name: string; email: string }, r: { amount: string; what: string; full: boolean; isPlan: boolean; refundId: string; creditsTaken: number }) {
  const heading = `Your refund of ${r.amount} has started`;
  const lines = [
    `Hi ${to.name},`,
    `We have refunded ${r.amount} for your Kalavix payment (${r.what}). It goes back to the way you paid and usually arrives within 5–7 working days, depending on your bank.`,
    ...(r.full ? [r.isPlan ? "The plan time you paid for with this payment ends." : "The credits you bought with this payment are removed from your account."] : r.creditsTaken ? [`${r.creditsTaken} credits were removed from your account.`] : []),
    `Refund ID: ${r.refundId}`,
  ];
  return sendMail({ to: to.email, subject: heading, text: `${heading}\n\n${lines.join("\n\n")}`, html: emailLayout({ heading, intro: lines.map((l) => escapeHtml(l)).join("<br><br>") }) });
}
