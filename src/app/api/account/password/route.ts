import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { hashPassword, restartSessions, verifyPassword } from "@/lib/auth";
import { passwordSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ current: z.string().min(1).max(128), next: passwordSchema }));
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(body.current, row.passwordHash))) throw new HttpError(400, "Your current password is incorrect.");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.next) } });
  await restartSessions(row); // other devices are signed out
  await logActivity(user.id, "user.password.change", "user", user.id);
  return ok({ ok: true });
});
