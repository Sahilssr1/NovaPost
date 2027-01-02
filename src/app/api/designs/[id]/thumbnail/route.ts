import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { getOwnedDesign } from "@/lib/designs";
import { newKey, sniffImage, storage } from "@/lib/storage";
import { THUMB_FOLDER } from "@/lib/thumbs";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  const { dataUrl } = await parseBody(req, z.object({ dataUrl: z.string().max(3_000_000) }));
  const m = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);
  if (!m) throw new HttpError(422, "Thumbnail must be a PNG/JPEG/WebP data URL");
  const buf = Buffer.from(m[2], "base64");
  const mime = sniffImage(buf);
  if (!mime || mime === "image/svg+xml") throw new HttpError(422, "Invalid image");
  const { url } = await storage.put(newKey(THUMB_FOLDER, mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg"), buf, mime);
  if (d.thumbnailUrl?.startsWith("/uploads/")) await storage.remove(d.thumbnailUrl.replace("/uploads/", ""));
  // a new picture is not an edit: the design keeps its "last changed" time and its place in My designs
  const { updatedAt } = await prisma.design.findUniqueOrThrow({ where: { id: d.id }, select: { updatedAt: true } });
  await prisma.design.update({ where: { id: d.id }, data: { thumbnailUrl: url, updatedAt } });
  return ok({ thumbnailUrl: url });
});
