import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { getEntitlements } from "@/lib/plans";
import { imageSize, newKey, sanitizeSvg, sniffImage, storage, ALLOWED_IMAGE_TYPES } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";
import { withLock } from "@/lib/lock";

const MAX_BYTES = 10 * 1024 * 1024;

export const GET = handler(async () => {
  const user = await apiUser();
  const items = await prisma.upload.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 200 });
  const used = await prisma.upload.aggregate({ where: { userId: user.id }, _sum: { size: true } });
  return ok({ items, usedBytes: used._sum.size ?? 0 });
});

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`upload:${user.id}`, 60, 60 * 60 * 1000).ok) throw new HttpError(429, "Upload limit reached. Try again later.");
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(422, "Choose an image to upload.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "Images must be 10 MB or smaller.");
  let buf: Buffer = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(buf);
  if (!mime || !ALLOWED_IMAGE_TYPES[mime]) throw new HttpError(415, "Only PNG, JPG, WebP, GIF and SVG images are supported.");
  if (mime === "image/svg+xml") buf = Buffer.from(sanitizeSvg(buf.toString("utf8")));

  const dims = imageSize(buf, mime);
  // one at a time per account, so uploads sent together can't all pass the space check
  const upload = await withLock(`uploads:${user.id}`, async () => {
    const ent = await getEntitlements(user.id);
    const used = await prisma.upload.aggregate({ where: { userId: user.id }, _sum: { size: true } });
    if ((used._sum.size ?? 0) + buf.length > ent.limits.uploadsMb * 1024 * 1024)
      throw new HttpError(402, `Your ${ent.planName} plan includes ${ent.limits.uploadsMb} MB of uploads. Delete some files or upgrade.`, "LIMIT_UPLOADS");
    const { key, url } = await storage.put(newKey(`users/${user.id}`, ALLOWED_IMAGE_TYPES[mime]), buf, mime);
    return prisma.upload.create({
      data: { userId: user.id, name: file.name.slice(0, 120) || "image", url, storageKey: key, mime, size: buf.length, width: dims?.width, height: dims?.height },
    });
  });
  return ok({ upload }, { status: 201 });
});
