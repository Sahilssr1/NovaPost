import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { markPaymentPaid, verifyCheckoutSignature } from "@/lib/razorpay";

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ razorpay_order_id: z.string().max(60), razorpay_payment_id: z.string().max(60), razorpay_signature: z.string().max(200) }));
  // Use the order id we stored for this user — never trust a client-supplied order alone
  const payment = await prisma.payment.findFirst({ where: { razorpayOrderId: body.razorpay_order_id, userId: user.id } });
  if (!payment) throw new HttpError(404, "Payment not found");
  if (!verifyCheckoutSignature(payment.razorpayOrderId, body.razorpay_payment_id, body.razorpay_signature))
    throw new HttpError(400, "Payment verification failed. If money was deducted, it will be confirmed automatically or refunded by Razorpay.");
  const r = await markPaymentPaid(payment.razorpayOrderId, body.razorpay_payment_id);
  const invoice = await prisma.invoice.count({ where: { paymentId: payment.id } });
  return ok({ ok: true, alreadyProcessed: r.alreadyProcessed, invoice: invoice ? `/invoice/${payment.id}` : null });
});
