import "server-only";
import { prisma } from "./db";
import { HttpError } from "./http";
import { newKey, storage } from "./storage";
import { picturesIn } from "./design/pictures";
import type { DesignDoc } from "./design/types";

/** Where pictures and thumbnails of submitted templates live. They belong to the template, not to the creator's account. */
const FOLDER = "templates/creators";

const ext = (key: string) => key.split(".").pop() || "png";

/**
 * Gives a submitted design its own copy of the creator's uploads, so the template keeps working when the creator
 * deletes a photo or the whole account. Library photos and stickers are shared files and stay as they are.
 */
export async function adoptPictures(doc: DesignDoc, userId: string): Promise<{ doc: DesignDoc; keys: string[] }> {
  const used = picturesIn(doc);
  for (const key of used) {
    if (key.startsWith("users/") && !key.startsWith(`users/${userId}/`)) throw new HttpError(409, "This design has a picture from someone else's account. Use your own pictures or ones from the Photos panel.");
    if (!(await storage.exists(key))) throw new HttpError(400, "A picture in this design is missing. Open it in the editor, replace the picture and try again.");
  }
  let json = JSON.stringify(doc);
  const keys: string[] = [];
  for (const key of used.filter((k) => k.startsWith("users/"))) {
    const to = newKey(FOLDER, ext(key));
    await storage.copy(key, to);
    keys.push(to);
    json = json.split(`"/uploads/${key}"`).join(`"/uploads/${to}"`);
  }
  return { doc: JSON.parse(json) as DesignDoc, keys };
}

/** A first thumbnail, copied from the design. The reviewer's browser replaces it with one drawn from the template itself. */
export async function copyThumbnail(url: string | null): Promise<string | null> {
  const key = url?.startsWith("/uploads/") ? url.slice(9).split("?")[0] : null;
  return key && (await storage.exists(key)) ? storage.copy(key, newKey(FOLDER, ext(key))) : null;
}

/** Removes the files of a submission that never went live. */
export async function removeSubmissionFiles(t: { design: unknown; thumbnailUrl: string | null }) {
  const keys = [...picturesIn(t.design), ...picturesIn([t.thumbnailUrl])].filter((k) => k.startsWith(`${FOLDER}/`));
  await Promise.all(keys.map((k) => storage.remove(k)));
}

/** Uploads that a creator's templates still use (templates sent before pictures were copied). */
export async function uploadsInTemplates(userId: string): Promise<Map<string, string>> {
  const mine = await prisma.template.findMany({ where: { createdById: userId, status: { not: "REJECTED" } }, select: { title: true, design: true } });
  return new Map(mine.flatMap((t) => picturesIn(t.design).map((k) => [k, t.title] as const)));
}
