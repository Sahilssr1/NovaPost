import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { brandKitSchema } from "@/lib/brand";
import { getEntitlements } from "@/lib/plans";

export const GET = handler(async () => {
  const user = await apiUser();
  const kits = await prisma.brandKit.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
  return ok({ kits });
});

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, brandKitSchema);
  const ent = await getEntitlements(user.id);
  const count = await prisma.brandKit.count({ where: { userId: user.id } });
  if (count >= ent.limits.maxBrandKits) throw new HttpError(402, `Your ${ent.planName} plan allows ${ent.limits.maxBrandKits} brand kit${ent.limits.maxBrandKits > 1 ? "s" : ""}. Upgrade to add more.`, "LIMIT_BRANDKITS");
  const isDefault = body.isDefault || count === 0;
  if (isDefault) await prisma.brandKit.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  const kit = await prisma.brandKit.create({ data: { ...body, isDefault, userId: user.id, colors: body.colors, fonts: body.fonts as Prisma.InputJsonValue, socials: body.socials as Prisma.InputJsonValue } });
  return ok({ kit }, { status: 201 });
});
