import { prisma } from "@/lib/db";
import { onAdminHost, startSession, verifyPassword } from "@/lib/auth";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { loginSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity";
import bcrypt from "bcryptjs";

const DUMMY_HASH = bcrypt.hashSync("timing-equaliser", 12);

export const POST = handler(async (req: Request) => {
  const body = await parseBody(req, loginSchema);
  const rl = rateLimit(`login:${clientIp(req)}:${body.email}`, 8, 15 * 60 * 1000);
  if (!rl.ok) throw new HttpError(429, `Too many attempts. Try again in ${Math.ceil(rl.retryAfter / 60)} minutes.`);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  // constant-ish work whether or not the user exists
  const valid = await verifyPassword(body.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw new HttpError(401, "Incorrect email or password.");
  if (user.status !== "ACTIVE") throw new HttpError(403, "This account has been suspended. Contact support.");
  // the admin site's login is for staff only; customers log in on the main site
  if ((await onAdminHost()) && user.role !== "ADMIN" && user.role !== "EDITOR") throw new HttpError(403, "This login is only for Kalavix staff. Please log in on kalavix.in instead.");
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await startSession(user);
  await logActivity(user.id, "user.login", "user", user.id);
  return ok({ user: { id: user.id, name: user.name, role: user.role } });
});
