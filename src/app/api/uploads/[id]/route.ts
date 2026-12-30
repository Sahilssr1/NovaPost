import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { storage } from "@/lib/storage";
import { uploadsInTemplates } from "@/lib/creator-files";
import { Prisma } from "@prisma/client";
import { toKit } from "@/lib/brand";

export const DELETE = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const u = await prisma.upload.findFirst({ where: { id: (await params).id, userId: user.id } });
  if (!u) throw new HttpError(404, "Upload not found");
  // removing an image that a creator's template uses would break it for everyone (also while it is back to draft)
  const usedBy = (await uploadsInTemplates(user.id)).get(u.storageKey || u.url.replace("/uploads/", ""));
  if (usedBy) throw new HttpError(409, `This image is used in your template “${usedBy}”, so it can't be deleted.`);
  await prisma.upload.delete({ where: { id: u.id } });
  // take it out of the brand kits too, so they never show a broken picture
  for (const kit of await prisma.brandKit.findMany({ where: { userId: user.id } })) {
    const { assets, logoUrl } = toKit(kit);
    const keep = <T extends { url: string }>(list: T[]) => list.filter((a) => a.url !== u.url);
    const next = { ...assets, logos: keep(assets.logos), photos: keep(assets.photos), graphics: keep(assets.graphics) };
    const inAssets = next.logos.length + next.photos.length + next.graphics.length !== assets.logos.length + assets.photos.length + assets.graphics.length;
    if (inAssets || logoUrl === u.url)
      await prisma.brandKit.update({ where: { id: kit.id }, data: { ...(inAssets ? { assets: next as Prisma.InputJsonValue } : {}), ...(logoUrl === u.url ? { logoUrl: null } : {}) } });
  }
  await storage.remove(u.storageKey);
  return ok({ ok: true });
});
