import { z } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { removeBackground } from "@/lib/ai";
import { guardAi } from "@/lib/ai-guard";
import { newKey, storage } from "@/lib/storage";

/** Removes the background of a locally stored image and saves the result as a new upload. */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const { src } = await parseBody(req, z.object({ src: z.string().max(500) }));
  if (!src.startsWith("/uploads/") || src.includes("..")) throw new HttpError(422, "Upload the image first, then remove its background.");
  const record = await guardAi(user.id, "aiBackgroundRemoval", "remove-bg");
  const buf = await readFile(path.join(process.cwd(), "public", src)).catch(() => null);
  if (!buf) throw new HttpError(404, "Image not found");
  const png = await removeBackground(buf);
  const { key, url } = await storage.put(newKey(`users/${user.id}`, "png"), png, "image/png");
  const upload = await prisma.upload.create({ data: { userId: user.id, name: "background-removed.png", url, storageKey: key, mime: "image/png", size: png.length } });
  await record();
  return ok({ upload });
});
