import { z } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { chargeCredits, getCreditConfig, getWallet } from "@/lib/credits";
import { withLock, withSlot } from "@/lib/lock";
import { getEntitlements } from "@/lib/plans";
import { rateLimit } from "@/lib/rate-limit";
import { removeBackground, removerConfigured } from "@/lib/remover";
import { getFlags } from "@/lib/settings";
import { newKey, storage } from "@/lib/storage";

const PHOTOS = ["image/jpeg", "image/png", "image/webp"];

/** Removes the background of one of the user's own uploads and saves the result as a new upload. Costs credits only when it works. */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const { src } = await parseBody(req, z.object({ src: z.string().max(500) }));
  if (!removerConfigured() || !(await getFlags()).aiBackgroundRemoval) throw new HttpError(403, "The background remover is turned off.", "REMOVER_OFF");
  const source = await prisma.upload.findFirst({ where: { userId: user.id, url: src } });
  if (!source) throw new HttpError(404, "Upload this picture to your account first, then remove its background.");
  if (!PHOTOS.includes(source.mime)) throw new HttpError(422, "This works with JPG, PNG and WebP photos.");
  if (!rateLimit(`remove-bg:${user.id}`, 30, 60 * 60 * 1000).ok) throw new HttpError(429, "That's a lot of pictures at once. Please try again in an hour.");

  return withSlot(`remove-bg:${user.id}`, 1, () => new HttpError(429, "Your last picture isn't ready yet. Please wait a moment."), async () => {
    const [{ removeBg: cost }, wallet, ent] = await Promise.all([getCreditConfig(), getWallet(user.id), getEntitlements(user.id)]);
    // check before the work; both are checked again when saving
    if (wallet.total < cost) throw new HttpError(402, `Removing a background needs ${cost} credit${cost === 1 ? "" : "s"} and you have ${wallet.total}.`, "NO_CREDITS");
    const checkSpace = async (extra: number) => {
      const used = await prisma.upload.aggregate({ where: { userId: user.id }, _sum: { size: true } });
      if ((used._sum.size ?? 0) + extra > ent.limits.uploadsMb * 1024 * 1024)
        throw new HttpError(402, `Your ${ent.planName} plan includes ${ent.limits.uploadsMb} MB of uploads. Delete some files or upgrade. No credits were used.`, "LIMIT_UPLOADS");
    };
    await checkSpace(1);
    const photo = await readFile(path.join(process.cwd(), "public", "uploads", source.storageKey)).catch(() => null);
    if (!photo) throw new HttpError(404, "This picture is no longer on the server. Please upload it again.");

    const cut = await removeBackground(photo);
    const { upload, balance } = await withLock(`uploads:${user.id}`, async () => {
      await checkSpace(cut.data.length);
      const { key, url } = await storage.put(newKey(`users/${user.id}`, "webp"), cut.data, "image/webp");
      try {
        return await chargeCredits(user.id, cost, { what: "Removing a background", reason: "REMOVE_BG", note: "Background removed" }, async (tx) => {
          const upload = await tx.upload.create({
            data: { userId: user.id, name: `${source.name.replace(/\.\w{2,5}$/, "").slice(0, 90)} (no background).webp`, url, storageKey: key, mime: "image/webp", size: cut.data.length, width: cut.width, height: cut.height },
          });
          return { upload, ref: upload.id };
        });
      } catch (e) {
        await storage.remove(key);
        throw e;
      }
    });
    await logActivity(user.id, "upload.remove-bg", undefined, undefined, { cost });
    return ok({ upload, cost, balance });
  });
});
