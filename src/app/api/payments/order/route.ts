import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { createRazorpayOrder } from "@/lib/razorpay";
import { rateLimit } from "@/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`order:${user.id}`, 20, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many payment attempts. Try again later.");
  const { planCode, interval } = await parseBody(req, z.object({ planCode: z.string().max(20), interval: z.enum(["MONTHLY", "YEARLY"]) }));
  const plan = await prisma.plan.findUnique({ where: { code: planCode } });
  if (!plan || !plan.active) throw new HttpError(404, "Plan not found");
  const amount = interval === "YEARLY" ? plan.priceYearlyPaise : plan.priceMonthlyPaise;
  if (amount < 100) throw new HttpError(422, "This plan is free — no payment needed.");
  const receipt = `np_${Date.now().toString(36)}`;
  const orderId = await createRazorpayOrder({ amountPaise: amount, currency: plan.currency, receipt, notes: { userId: user.id, planCode: plan.code, interval } });
  await prisma.payment.create({ data: { userId: user.id, planId: plan.id, interval, amountPaise: amount, currency: plan.currency, razorpayOrderId: orderId } });
  return ok({ orderId, amount, currency: plan.currency, keyId: process.env.RAZORPAY_KEY_ID, planName: plan.name, user: { name: user.name, email: user.email } });
});
