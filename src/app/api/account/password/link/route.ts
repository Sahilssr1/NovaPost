import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hasOwnPassword, sendPasswordLink } from "@/lib/password-reset";
import { logActivity } from "@/lib/activity";

/**
 * Settings → Password for accounts made with Google: emails a link to set a password. It goes through the
 * mailbox on purpose, so someone who only finds an open browser can't add a password of their own.
 */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`forgot:email:${user.email}`, 3, 60 * 60 * 1000).ok) throw new HttpError(429, "We've already sent you 3 links in the last hour. Please check your inbox and spam folder.");
  const sent = await sendPasswordLink(user, { ip: clientIp(req), first: !(await hasOwnPassword(user.id)) });
  if (!sent) throw new HttpError(502, "We couldn't send the email just now. Please try again in a minute.");
  await logActivity(user.id, "user.password.reset_requested", "user", user.id);
  return ok({ ok: true });
});
