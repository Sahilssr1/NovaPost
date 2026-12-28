import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { emailSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hasOwnPassword, sendPasswordLink } from "@/lib/password-reset";
import { logActivity } from "@/lib/activity";

/**
 * Sends a password reset link. Always answers the same way, so it can't be
 * used to find out which emails have accounts.
 */
export const POST = handler(async (req: Request) => {
  const { email } = await parseBody(req, z.object({ email: emailSchema }));
  const ip = clientIp(req);
  if (!rateLimit(`forgot:ip:${ip}`, 40, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many requests. Please try again in a while.");
  const done = ok({ ok: true });
  if (!rateLimit(`forgot:email:${email}`, 3, 60 * 60 * 1000).ok) return done; // quietly cap emails per address

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, status: true } });
  if (!user || user.status !== "ACTIVE") return done;

  await sendPasswordLink(user, { ip, first: !(await hasOwnPassword(user.id)) });
  await logActivity(user.id, "user.password.reset_requested", "user", user.id);
  return done;
});
