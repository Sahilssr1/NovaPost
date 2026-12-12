import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { ROLES, USER_STATUSES } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

export const PATCH = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await apiAdmin();
  const { id } = await params;
  const body = await parseBody(req, z.object({ role: z.enum(ROLES).optional(), status: z.enum(USER_STATUSES).optional(), name: z.string().trim().min(1).max(80).optional() }));
  if (id === admin.id && (body.role && body.role !== "ADMIN" || body.status === "SUSPENDED")) throw new HttpError(400, "You can't demote or suspend your own account.");
  const user = await prisma.user.update({ where: { id }, data: body, select: { id: true, role: true, status: true, name: true } }).catch(() => null);
  if (!user) throw new HttpError(404, "User not found");
  await logActivity(admin.id, "admin.user.update", "user", id, body);
  return ok({ user });
});
