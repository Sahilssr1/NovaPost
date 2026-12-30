import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { listPage, listQuery } from "@/lib/admin-list";

/** One page of memberships or payments, newest first, with search and a status filter. */
export const POST = handler(async (req: Request) => {
  await apiAdmin();
  const { list, status, ...b } = await parseBody(
    req,
    listQuery.extend({ list: z.enum(["subscriptions", "payments"]), status: z.enum(["", "ACTIVE", "EXPIRED", "CANCELLED", "PAID", "CREATED", "REFUNDED", "FAILED"]).default("") }),
  );
  const person = [{ user: { email: { contains: b.q } } }, { user: { name: { contains: b.q } } }];

  if (list === "subscriptions") {
    const now = new Date();
    const where: Prisma.SubscriptionWhereInput = {
      ...(b.q ? { OR: [...person, { plan: { name: { contains: b.q } } }] } : {}),
      ...(status === "ACTIVE" ? { status, currentPeriodEnd: { gt: now } } : status === "EXPIRED" ? { status: "ACTIVE", currentPeriodEnd: { lte: now } } : status === "CANCELLED" ? { status } : {}),
    };
    return ok(await listPage(b, () => prisma.subscription.count({ where }), (range) => prisma.subscription.findMany({
      where, ...range, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, status: true, interval: true, currentPeriodStart: true, currentPeriodEnd: true, plan: { select: { name: true } }, user: { select: { email: true, name: true } } },
    })));
  }

  const where: Prisma.PaymentWhereInput = {
    ...(b.q ? { OR: [...person, { razorpayPaymentId: { contains: b.q } }, { razorpayOrderId: { contains: b.q } }, { plan: { name: { contains: b.q } } }, { invoice: { number: { contains: b.q } } }] } : {}),
    ...(status === "PAID" || status === "CREATED" || status === "REFUNDED" || status === "FAILED" ? { status } : {}),
  };
  return ok(await listPage(b, () => prisma.payment.count({ where }), (range) => prisma.payment.findMany({
    where, ...range, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, createdAt: true, credits: true, interval: true, amountPaise: true, status: true, failureReason: true, razorpayPaymentId: true, razorpayOrderId: true, plan: { select: { name: true } }, user: { select: { email: true, name: true } }, invoice: { select: { number: true } } },
  })));
});
