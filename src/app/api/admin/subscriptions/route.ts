import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { onAdminCancel, onChange } from "@/lib/referral/engine";
import { requeuePremium } from "@/lib/referral/premium";

/** Manually grant (comp) or cancel a plan — e.g. for offline payments, testing, or support. */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const body = await parseBody(req, z.discriminatedUnion("action", [
    z.object({ action: z.literal("grant"), userId: z.string(), planCode: z.string(), days: z.number().int().min(1).max(3660) }),
    z.object({ action: z.literal("cancel"), subscriptionId: z.string() }),
  ]));
  if (body.action === "grant") {
    const plan = await prisma.plan.findUnique({ where: { code: body.planCode } });
    const user = await prisma.user.findUnique({ where: { id: body.userId } });
    if (!plan || !user) throw new HttpError(404, "User or plan not found");
    await prisma.$transaction((tx) => requeuePremium(tx, user.id)); // unused reward days wait until this plan ends
    await prisma.subscription.updateMany({ where: { userId: user.id, status: "ACTIVE" }, data: { status: "CANCELLED" } });
    const now = new Date();
    const sub = await prisma.subscription.create({ data: { userId: user.id, planId: plan.id, status: "ACTIVE", interval: "MONTHLY", currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + body.days * 86400000) } });
    await prisma.user.update({ where: { id: user.id }, data: { planCreditsPeriod: null } }); // plan credits arrive now
    await logActivity(admin.id, "admin.subscription.grant", "subscription", sub.id, { userId: user.id, plan: plan.code, days: body.days });
    return ok({ subscription: sub });
  }
  const sub = await prisma.subscription.findUnique({ where: { id: body.subscriptionId } });
  if (!sub) throw new HttpError(404, "Subscription not found");
  if (sub.source === "PAID") await prisma.$transaction((tx) => requeuePremium(tx, sub.userId));
  await prisma.subscription.update({ where: { id: sub.id }, data: { status: "CANCELLED" } });
  if (sub.source === "PAID") await onAdminCancel(sub.userId, sub.planId);
  await onChange(sub.userId);
  await logActivity(admin.id, "admin.subscription.cancel", "subscription", body.subscriptionId);
  return ok({ ok: true });
});
