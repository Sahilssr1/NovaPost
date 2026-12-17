import { HttpError, apiStaff, handler, ok } from "@/lib/http";
import { ALLOWED_IMAGE_TYPES, imageSize, newKey, sanitizeSvg, sniffImage, storage } from "@/lib/storage";
import { rateLimit } from "@/lib/rate-limit";

// a little under the Nginx request limit (15 MB)
const MAX_BYTES = 14 * 1024 * 1024;

/** Stores one image made by the PSD/SVG template importer (a layer, or a piece of vector art). Staff only. */
export const POST = handler(async (req: Request) => {
  const user = await apiStaff();
  if (!rateLimit(`import-asset:${user.id}`, 2000, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many uploads. Try again later.");
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(422, "No file received.");
  if (file.size > MAX_BYTES) throw new HttpError(413, "This layer is larger than 14 MB.");
  let buf: Buffer = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(buf);
  if (!mime || !ALLOWED_IMAGE_TYPES[mime]) throw new HttpError(415, "Only PNG, JPG, WebP and SVG are supported.");
  if (mime === "image/svg+xml") buf = Buffer.from(sanitizeSvg(buf.toString("utf8")));
  const { url } = await storage.put(newKey("templates/imports", ALLOWED_IMAGE_TYPES[mime]), buf, mime);
  return ok({ url, ...(imageSize(buf, mime) ?? {}) }, { status: 201 });
});
