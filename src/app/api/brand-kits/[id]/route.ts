import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parsePatch } from "@/lib/http";
import { brandKitSchema, foreignAsset } from "@/lib/brand";
import { clearEmptied } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

async function owned(userId: string, id: string) {
  const k = await prisma.brandKit.findFirst({ where: { id, userId } });
  if (!k) throw new HttpError(404, "Brand kit not found");
  return k;
}

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const kit = await owned(user.id, (await params).id);
  const body = await parsePatch(req, brandKitSchema);
  if (foreignAsset(user.id, body.assets)) throw new HttpError(422, "Upload the picture first, then add it to your brand kit.");
  if (body.isDefault) await prisma.brandKit.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  const updated = await prisma.brandKit.update({
    where: { id: kit.id },
    data: { ...(clearEmptied(body) as Prisma.BrandKitUpdateInput), fonts: body.fonts as Prisma.InputJsonValue | undefined, socials: body.socials as Prisma.InputJsonValue | undefined, colors: body.colors, assets: body.assets as Prisma.InputJsonValue | undefined },
  });
  return ok({ kit: updated });
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const kit = await owned(user.id, (await params).id);
  await prisma.brandKit.delete({ where: { id: kit.id } });
  if (kit.isDefault) {
    const next = await prisma.brandKit.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
    if (next) await prisma.brandKit.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  return ok({ ok: true });
});
