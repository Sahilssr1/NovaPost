import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { storage } from "@/lib/storage";

export const DELETE = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const u = await prisma.upload.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!u) throw new HttpError(404, "Upload not found");
  // a creator's published or in-review templates may use this image; removing it would break them for everyone
  const mine = await prisma.template.findMany({ where: { createdById: user.id, status: { in: ["PUBLISHED", "PENDING_REVIEW"] } }, select: { title: true, design: true } });
  const usedBy = mine.find((t) => JSON.stringify(t.design).includes(u.url));
  if (usedBy) throw new HttpError(409, `This image is used in your template “${usedBy.title}”, so it can't be deleted.`);
  await prisma.upload.delete({ where: { id: u.id } });
  await storage.remove(u.storageKey);
  return ok({ ok: true });
});
