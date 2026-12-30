import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";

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
    await prisma.subscription.updateMany({ where: { userId: user.id, status: "ACTIVE" }, data: { status: "CANCELLED" } });
    const now = new Date();
    const sub = await prisma.subscription.create({ data: { userId: user.id, planId: plan.id, status: "ACTIVE", interval: "MONTHLY", currentPeriodStart: now, currentPeriodEnd: new Date(now.getTime() + body.days * 86400000) } });
    await prisma.user.update({ where: { id: user.id }, data: { planCreditsPeriod: null } }); // plan credits arrive now
    await logActivity(admin.id, "admin.subscription.grant", "subscription", sub.id, { userId: user.id, plan: plan.code, days: body.days });
    return ok({ subscription: sub });
  }
  await prisma.subscription.update({ where: { id: body.subscriptionId }, data: { status: "CANCELLED" } });
  await logActivity(admin.id, "admin.subscription.cancel", "subscription", body.subscriptionId);
  return ok({ ok: true });
});
