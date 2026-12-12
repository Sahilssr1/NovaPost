import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiStaff, handler, ok, parseBody } from "@/lib/http";
import { newKey, sniffImage, storage } from "@/lib/storage";

/** Stores a rendered PNG/JPEG/WebP thumbnail (from the editor renderer or an admin upload). */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await apiStaff();
  const id = (await params).id;
  const t = await prisma.template.findUnique({ where: { id }, select: { id: true, thumbnailUrl: true } });
  if (!t) throw new HttpError(404, "Template not found");
  const { dataUrl } = await parseBody(req, z.object({ dataUrl: z.string().max(4_000_000) }));
  const m = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);
  if (!m) throw new HttpError(422, "Thumbnail must be a PNG/JPEG/WebP data URL");
  const buf = Buffer.from(m[2], "base64");
  const mime = sniffImage(buf);
  if (!mime || mime === "image/svg+xml") throw new HttpError(422, "Invalid image");
  const { url } = await storage.put(newKey("templates", mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg"), buf, mime);
  if (t.thumbnailUrl?.startsWith("/uploads/")) await storage.remove(t.thumbnailUrl.replace("/uploads/", ""));
  await prisma.template.update({ where: { id }, data: { thumbnailUrl: url } });
  return ok({ thumbnailUrl: url });
});
