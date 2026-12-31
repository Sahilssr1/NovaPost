import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { apply } from "@/lib/referral/partners";
import { applyPartnerSchema } from "@/lib/referral/rules";

/** Apply to the affiliate or ambassador programme (again after a rejection). */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`partner-apply:${user.id}`, 6, 3600_000).ok) throw new HttpError(429, "Too many attempts. Please try again in an hour.");
  const p = await apply(user.id, await parseBody(req, applyPartnerSchema));
  return ok({ status: p.status }, { status: 201 });
});
