import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { hashPassword, restartSessions } from "@/lib/auth";
import { passwordSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { hashResetToken } from "@/lib/password-reset";
import { logActivity } from "@/lib/activity";
import { onVerified } from "@/lib/referral/engine";

const EXPIRED = "This reset link has expired or was already used. Please request a new one.";

export const POST = handler(async (req: Request) => {
  const body = await parseBody(req, z.object({ token: z.string().min(20).max(200), password: passwordSchema }));
  if (!rateLimit(`reset:${clientIp(req)}`, 100, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many attempts. Please try again later.");

  const row = await prisma.passwordReset.findUnique({
    where: { tokenHash: hashResetToken(body.token) },
    include: { user: { select: { id: true, name: true, role: true, status: true } } },
  });
  if (!row || row.usedAt || row.expiresAt < new Date()) throw new HttpError(400, EXPIRED);
  if (row.user.status !== "ACTIVE") throw new HttpError(403, "This account has been suspended. Contact support.");

  // mark used first so the same link can't be used twice at the same moment
  const claimed = await prisma.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (claimed.count !== 1) throw new HttpError(400, EXPIRED);

  await prisma.user.update({ where: { id: row.user.id }, data: { passwordHash: await hashPassword(body.password), lastLoginAt: new Date() } });
  await prisma.passwordReset.deleteMany({ where: { userId: row.user.id, usedAt: null } });
  await restartSessions(row.user); // signs out other devices, logs this browser in
  await logActivity(row.user.id, "user.password.reset", "user", row.user.id);
  void onVerified(row.user.id); // the link came by email, so the address is theirs
  return ok({ ok: true });
});
