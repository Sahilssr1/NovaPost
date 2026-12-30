import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { createRazorpayOrder } from "@/lib/razorpay";
import { rateLimit } from "@/lib/rate-limit";
import { getBilling } from "@/lib/invoice";

/**
 * Starts a Razorpay order for a membership ({ planCode, interval }) or a credit pack ({ packCode }).
 * The amount always comes from the database, never from the browser.
 */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`order:${user.id}`, 20, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many payment attempts. Try again later.");
  const body = await parseBody(
    req,
    z.union([z.object({ packCode: z.string().max(20) }), z.object({ planCode: z.string().max(20), interval: z.enum(["MONTHLY", "YEARLY"]) })]),
  );
  // the state decides which tax is on the invoice, so it is asked once before the first payment
  if (!(await getBilling(user.id))) throw new HttpError(428, "Please choose your state for the invoice first.", "BILLING_DETAILS");
  const receipt = `kx_${Date.now().toString(36)}`;
  const buyer = { name: user.name, email: user.email };

  if ("packCode" in body) {
    const pack = await prisma.creditPack.findUnique({ where: { code: body.packCode } });
    if (!pack || !pack.active) throw new HttpError(404, "Credit pack not found");
    if (pack.pricePaise < 100) throw new HttpError(422, "This pack has no price set.");
    const credits = pack.credits + pack.bonus;
    const orderId = await createRazorpayOrder({ amountPaise: pack.pricePaise, currency: "INR", receipt, notes: { userId: user.id, packCode: pack.code, credits: String(credits) } });
    await prisma.payment.create({ data: { userId: user.id, packId: pack.id, credits, interval: "ONE_TIME", amountPaise: pack.pricePaise, currency: "INR", razorpayOrderId: orderId } });
    return ok({ orderId, amount: pack.pricePaise, currency: "INR", keyId: process.env.RAZORPAY_KEY_ID, title: `${credits} credits`, user: buyer });
  }

  const plan = await prisma.plan.findUnique({ where: { code: body.planCode } });
  if (!plan || !plan.active) throw new HttpError(404, "Plan not found");
  const amount = body.interval === "YEARLY" ? plan.priceYearlyPaise : plan.priceMonthlyPaise;
  if (amount < 100) throw new HttpError(422, "This plan is free — no payment needed.");
  const orderId = await createRazorpayOrder({ amountPaise: amount, currency: plan.currency, receipt, notes: { userId: user.id, planCode: plan.code, interval: body.interval } });
  await prisma.payment.create({ data: { userId: user.id, planId: plan.id, interval: body.interval, amountPaise: amount, currency: plan.currency, razorpayOrderId: orderId } });
  return ok({ orderId, amount, currency: plan.currency, keyId: process.env.RAZORPAY_KEY_ID, title: `${plan.name} — ${body.interval === "YEARLY" ? "yearly" : "monthly"}`, planName: plan.name, user: buyer });
});
