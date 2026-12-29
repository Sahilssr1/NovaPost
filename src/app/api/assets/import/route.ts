import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { PROVIDERS } from "@/lib/assets/providers";
import { rateLimit } from "@/lib/rate-limit";
import { newKey, sniffImage, storage, ALLOWED_IMAGE_TYPES } from "@/lib/storage";

const MAX_BYTES = 15 * 1024 * 1024;
const HOUR = 60 * 60 * 1000;

/**
 * Mirrors a third-party image into local storage with its licence metadata.
 * The item is re-fetched from the provider so licence data can't be spoofed.
 */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const { provider, externalId } = await parseBody(req, z.object({ provider: z.string().max(30), externalId: z.string().max(80) }));
  const existing = await prisma.asset.findUnique({ where: { provider_externalId: { provider, externalId } }, include: { license: true } });
  if (existing) return ok({ asset: existing });
  // each new photo is stored on our server for everyone (one that is already here doesn't count)
  if (!rateLimit(`asset-import:${user.id}`, 100, HOUR).ok || !rateLimit(`asset-import-day:${user.id}`, 300, 24 * HOUR).ok) throw new HttpError(429, "You've added a lot of new photos in a short time. Please try again later.");

  const p = PROVIDERS[provider];
  if (!p || !p.enabled()) throw new HttpError(400, "Provider unavailable");
  const item = await p.get(externalId);
  if (!item) throw new HttpError(404, "Asset not found or its licence doesn't allow commercial use.");
  const license = await prisma.license.findUnique({ where: { code: item.licenseCode } });
  if (!license?.commercialUse) throw new HttpError(422, "This asset's licence doesn't permit commercial use.");

  let res = await fetch(item.fullUrl, { headers: { "User-Agent": "Kalavix/0.1" }, signal: AbortSignal.timeout(15000) });
  for (const alt of item.altUrls ?? []) {
    if (res.ok) break;
    res = await fetch(alt, { headers: { "User-Agent": "Kalavix/0.1" }, signal: AbortSignal.timeout(15000) });
  }
  if (res.status === 429 || res.status === 403) throw new HttpError(503, `${p.name} is busy right now. Please try again in a minute.`);
  if (!res.ok) throw new HttpError(502, "Couldn't download the image from the provider.");
  if (Number(res.headers.get("content-length")) > MAX_BYTES) throw new HttpError(413, "Image is too large to import.");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new HttpError(413, "Image is too large to import.");
  const mime = sniffImage(buf);
  if (!mime || mime === "image/svg+xml") throw new HttpError(415, "Unsupported image type from provider.");
  const { url } = await storage.put(newKey(`assets/${provider}`, ALLOWED_IMAGE_TYPES[mime]), buf, mime);
  try {
    const asset = await prisma.asset.create({
      data: {
        provider, externalId, kind: "IMAGE", title: item.title.slice(0, 200), url, thumbUrl: item.thumbUrl, sourceUrl: item.sourceUrl, creator: item.creator?.slice(0, 200),
        attribution: item.attribution?.slice(0, 500), width: item.width, height: item.height, licenseId: license.id,
      },
      include: { license: true },
    });
    return ok({ asset }, { status: 201 });
  } catch (e) {
    // the same photo tapped twice quickly: the other request saved it first, so use that one
    if ((e as { code?: string }).code !== "P2002") throw e;
    await storage.remove(url.replace("/uploads/", "")).catch(() => undefined);
    const asset = await prisma.asset.findFirst({ where: { provider, externalId }, include: { license: true } });
    if (!asset) throw e;
    return ok({ asset });
  }
});
