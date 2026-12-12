import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { storage } from "@/lib/storage";

export const DELETE = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const u = await prisma.upload.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!u) throw new HttpError(404, "Upload not found");
  await prisma.upload.delete({ where: { id: u.id } });
  await storage.remove(u.storageKey);
  return ok({ ok: true });
});
