import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { getReferralConfig, setReferralConfig } from "@/lib/referral/config";
import { referralConfigSchema } from "@/lib/referral/rules";

export const GET = handler(async () => {
  await apiAdmin();
  return ok({ config: await getReferralConfig(), plans: await prisma.plan.findMany({ where: { active: true, priceMonthlyPaise: { gt: 0 } }, orderBy: { sortOrder: "asc" }, select: { code: true, name: true } }) });
});

export const PUT = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const before = await getReferralConfig();
  const next = await parseBody(req, referralConfigSchema);
  for (const code of [next.refer.premiumPlan, next.refer.pass.planCode]) if (!(await prisma.plan.count({ where: { code } }))) throw new HttpError(422, "Choose a plan from the list.");
  const config = await setReferralConfig(next);
  await logActivity(admin.id, "admin.referral.settings", "setting", "referrals", { before, after: config });
  return ok({ config });
});
