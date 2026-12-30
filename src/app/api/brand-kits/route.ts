import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { brandKitSchema, foreignAsset } from "@/lib/brand";
import { getEntitlements } from "@/lib/plans";
import { withLock } from "@/lib/lock";

export const GET = handler(async () => {
  const user = await apiUser();
  const kits = await prisma.brandKit.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
  return ok({ kits });
});

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, brandKitSchema);
  if (foreignAsset(user.id, body.assets)) throw new HttpError(422, "Upload the picture first, then add it to your brand kit.");
  const kit = await withLock(`brand-kits:${user.id}`, async () => {
    const ent = await getEntitlements(user.id);
    const count = await prisma.brandKit.count({ where: { userId: user.id } });
    if (ent.limits.maxBrandKits >= 0 && count >= ent.limits.maxBrandKits) throw new HttpError(402, `Your ${ent.planName} plan allows ${ent.limits.maxBrandKits} brand kit${ent.limits.maxBrandKits > 1 ? "s" : ""}. Upgrade to add more.`, "LIMIT_BRANDKITS");
    const isDefault = body.isDefault || count === 0;
    if (isDefault) await prisma.brandKit.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    return prisma.brandKit.create({
      data: { ...body, isDefault, userId: user.id, colors: body.colors, fonts: body.fonts as Prisma.InputJsonValue, socials: body.socials as Prisma.InputJsonValue, assets: body.assets as Prisma.InputJsonValue | undefined },
    });
  });
  return ok({ kit }, { status: 201 });
});
