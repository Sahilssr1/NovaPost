import { prisma } from "@/lib/db";
import { handler, ok } from "@/lib/http";
import { razorpayConfigured } from "@/lib/razorpay";

export const GET = handler(async () => {
  const plans = await prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  return ok({ plans, paymentsEnabled: razorpayConfigured() });
});
