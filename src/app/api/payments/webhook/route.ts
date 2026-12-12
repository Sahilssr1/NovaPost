import { prisma } from "@/lib/db";
import { markPaymentFailed, markPaymentPaid, verifyWebhookSignature } from "@/lib/razorpay";

type RazorpayEvent = { event: string; payload?: { payment?: { entity?: { id: string; order_id: string; error_description?: string } } } };

/** Razorpay webhook: configure in Dashboard → Webhooks with events payment.captured and payment.failed. */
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
  try {
    if (p?.order_id && (evt.event === "payment.captured" || evt.event === "order.paid")) await markPaymentPaid(p.order_id, p.id);
    else if (p?.order_id && evt.event === "payment.failed") await markPaymentFailed(p.order_id, p.error_description ?? "Payment failed");
  } catch (e) {
    console.error("webhook processing failed", e);
    return new Response("Processing error", { status: 500 }); // Razorpay will retry
  }
  if (eventId) await prisma.webhookEvent.create({ data: { id: eventId, type: evt.event, payload: raw.slice(0, 20000) } }).catch(() => undefined);
  return Response.json({ ok: true });
}
