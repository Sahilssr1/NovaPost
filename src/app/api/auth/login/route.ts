import { prisma } from "@/lib/db";
import { onAdminHost, startSession } from "@/lib/auth";
import { NOBODY_HASH, verifyPassword } from "@/lib/password";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { loginSchema } from "@/lib/validation";
import { clientIp, giveBack, rateLimit } from "@/lib/rate-limit";
import { withSlot } from "@/lib/lock";
import { logActivity } from "@/lib/activity";
import { rememberDevice } from "@/lib/referral/signup";

const WINDOW = 15 * 60 * 1000;

export const POST = handler(async (req: Request) => {
  const body = await parseBody(req, loginSchema);
  const ip = clientIp(req);
  // wrong passwords only (a good login is given back): per email, and per address against guessing across many emails
  const mine = `login:${ip}:${body.email}`, shared = `login-all:${ip}`;
  const one = rateLimit(mine, 8, WINDOW), all = rateLimit(shared, 120, WINDOW);
  const rl = one.ok ? all : one;
  if (!rl.ok) throw new HttpError(429, `Too many attempts. Try again in ${Math.ceil(rl.retryAfter / 60)} minutes.`);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  // constant-ish work whether or not the user exists
  const valid = await withSlot(`login:${ip}`, 10, () => new HttpError(503, "Too many people are logging in right now. Please try again in a few seconds.", "BUSY"), () =>
    verifyPassword(body.password, user?.passwordHash ?? NOBODY_HASH),
  );
  if (!user || !valid) throw new HttpError(401, "Incorrect email or password.");
  if (user.status !== "ACTIVE") throw new HttpError(403, "This account has been suspended. Contact support.");
  // the admin site's login is for staff only; customers log in on the main site
  if ((await onAdminHost()) && user.role !== "ADMIN" && user.role !== "EDITOR") throw new HttpError(403, "This login is only for Kalavix staff. Please log in on kalavix.in instead.");
  giveBack(mine);
  giveBack(shared);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await startSession(user);
  if (!(await onAdminHost())) await rememberDevice(user.id, req);
  await logActivity(user.id, "user.login", "user", user.id);
  return ok({ user: { id: user.id, name: user.name, role: user.role } });
});
