import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { buyPass } from "@/lib/referral/pass";

/** Plan days for credits. */
export const POST = handler(async () => {
  const user = await apiUser();
  if (!rateLimit(`pass:${user.id}`, 10, 3600_000).ok) throw new HttpError(429, "Too many attempts. Please try again in an hour.");
  return ok(await buyPass(user.id));
});
