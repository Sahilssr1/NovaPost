import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { storage } from "@/lib/storage";
import { uploadsInTemplates } from "@/lib/creator-files";

export const DELETE = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const u = await prisma.upload.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!u) throw new HttpError(404, "Upload not found");
  // removing an image that a creator's template uses would break it for everyone (also while it is back to draft)
  const usedBy = (await uploadsInTemplates(user.id)).get(u.storageKey || u.url.replace("/uploads/", ""));
  if (usedBy) throw new HttpError(409, `This image is used in your template “${usedBy}”, so it can't be deleted.`);
  await prisma.upload.delete({ where: { id: u.id } });
  await storage.remove(u.storageKey);
  return ok({ ok: true });
});
