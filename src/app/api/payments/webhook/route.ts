import { prisma } from "@/lib/db";
import { onDispute } from "@/lib/referral/engine";
import { markPaymentFailed, markPaymentPaid, markPaymentRefunded, verifyWebhookSignature } from "@/lib/razorpay";

type RazorpayEvent = { event: string; payload?: { payment?: { entity?: { id: string; order_id: string; amount: number; amount_refunded?: number; error_description?: string } }; dispute?: { entity?: { payment_id: string; amount?: number } } } };

/** Razorpay webhook: configure in Dashboard → Webhooks with events payment.captured, payment.failed, refund.processed and payment.dispute.created / won / lost / closed. */
export async function POST(req: Request) {
  const raw = await req.text(); // raw body is required for signature verification
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) return new Response("Invalid signature", { status: 400 });
  const eventId = req.headers.get("x-razorpay-event-id");
  let evt: RazorpayEvent;
  try {
    evt = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  if (eventId) {
    const seen = await prisma.webhookEvent.findUnique({ where: { id: eventId } });
    if (seen) return Response.json({ ok: true, duplicate: true });
  }
  const p = evt.payload?.payment?.entity;
  const d = evt.payload?.dispute?.entity;
  try {
    if (evt.event.startsWith("payment.dispute.")) {
      const id = d?.payment_id ?? p?.id;
      const mine = id ? await prisma.payment.findUnique({ where: { razorpayPaymentId: id }, select: { razorpayOrderId: true, amountPaise: true } }) : null;
      if (id && mine) {
        if (evt.event === "payment.dispute.created") await onDispute(id, true);
        else if (evt.event === "payment.dispute.lost") {
          await onDispute(id, false);
          // a lost dispute takes the money like a refund does
          await markPaymentRefunded({ id, order_id: mine.razorpayOrderId, amount: mine.amountPaise, amount_refunded: Math.min(mine.amountPaise, (p?.amount_refunded ?? 0) + (d?.amount ?? mine.amountPaise)) }, "CHARGEBACK");
        } else if (evt.event === "payment.dispute.won" || evt.event === "payment.dispute.closed") await onDispute(id, false);
      }
    } else if (p?.id && evt.event === "refund.processed") await markPaymentRefunded(p);
    // a payment we don't know (another website on the same Razorpay account) isn't ours: say OK, or Razorpay keeps
    // sending it and in the end switches the webhook off
    else if (p?.order_id && !(await prisma.payment.count({ where: { razorpayOrderId: p.order_id } }))) console.warn(`[webhook] ${evt.event} for an unknown order, ignored`);
    else if (p?.order_id && (evt.event === "payment.captured" || evt.event === "order.paid")) await markPaymentPaid(p.order_id, p.id);
    else if (p?.order_id && evt.event === "payment.failed") await markPaymentFailed(p.order_id, p.error_description ?? "Payment failed");
  } catch (e) {
    console.error("webhook processing failed", e);
    return new Response("Processing error", { status: 500 }); // Razorpay will retry
  }
  if (eventId) await prisma.webhookEvent.create({ data: { id: eventId, type: evt.event, payload: raw.slice(0, 20000) } }).catch(() => undefined);
  return Response.json({ ok: true });
}
