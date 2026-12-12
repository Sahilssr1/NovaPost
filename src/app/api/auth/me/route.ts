import { getCurrentUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { getEntitlements } from "@/lib/plans";

export const GET = handler(async () => {
  const user = await getCurrentUser();
  if (!user) return ok({ user: null });
  const ent = await getEntitlements(user.id);
  return ok({ user, plan: { code: ent.planCode, name: ent.planName, limits: ent.limits, periodEnd: ent.periodEnd } });
});
