import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { hashPassword, restartSessions, verifyPassword } from "@/lib/auth";
import { passwordSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";
import { giveBack, rateLimit } from "@/lib/rate-limit";

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ current: z.string().min(1).max(128), next: passwordSchema }));
  // someone at an open computer must not be able to guess the password here
  const key = `password:${user.id}`;
  if (!rateLimit(key, 8, 15 * 60 * 1000).ok) throw new HttpError(429, "Too many attempts. Please try again later.");
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(body.current, row.passwordHash))) throw new HttpError(400, "Your current password is incorrect.");
  giveBack(key);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.next) } });
  await restartSessions(row); // other devices are signed out
  await logActivity(user.id, "user.password.change", "user", user.id);
  return ok({ ok: true });
});
