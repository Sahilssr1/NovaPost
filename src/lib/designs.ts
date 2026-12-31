import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { HttpError } from "./http";
import { getEntitlements } from "./plans";
import { storage } from "./storage";
import { rateLimit } from "./rate-limit";
import { withLock } from "./lock";
import type { DesignDoc } from "./design/types";
import { onDesign } from "./referral/engine";

/* ---------- limits that keep one account from filling the server's disk ---------- */

const MB = 1024 * 1024;
/** One design. Real ones are far smaller: pictures are kept as separate files. */
const MAX_DESIGN_BYTES = 5 * MB;
/** All designs of one account together, with their old versions and the Trash (a bigger upload space on a plan counts here too). */
const MIN_SPACE_MB = 200;
const NEW_PER_HOUR = 300;
/** The Trash keeps this many designs; older ones are removed for good. */
export const TRASH_MAX = 200;

/** Changes to one account's list of designs happen one after another, so limits can't be passed by sending many at once. */
const designsLock = <T>(userId: string, fn: () => Promise<T>) => withLock(`designs:${userId}`, fn);

function sizeOf(data: DesignDoc) {
  const bytes = Buffer.byteLength(JSON.stringify(data));
  if (bytes > MAX_DESIGN_BYTES) throw new HttpError(413, "This design is too big to save. Remove some pages or elements, or split it into two designs.", "DESIGN_TOO_BIG");
  return bytes;
}

async function assertSpace(userId: string, adding: number) {
  const [{ used }] = await prisma.$queryRaw<{ used: bigint | number }[]>`
    SELECT COALESCE((SELECT SUM(octet_length(data)) FROM Design WHERE userId = ${userId}), 0)
         + COALESCE((SELECT SUM(octet_length(v.data)) FROM DesignVersion v JOIN Design d ON d.id = v.designId WHERE d.userId = ${userId}), 0) AS used`;
  const { limits } = await getEntitlements(userId);
  if (Number(used) + adding > Math.max(MIN_SPACE_MB, limits.uploadsMb) * MB)
    throw new HttpError(402, "Your designs take up too much space. Empty your Trash or delete some old designs, then try again.", "LIMIT_SPACE");
}

export async function assertCanCreateDesign(userId: string) {
  const ent = await getEntitlements(userId);
  if (ent.limits.maxDesigns < 0) return;
  const count = await prisma.design.count({ where: { userId, deletedAt: null } });
  if (count >= ent.limits.maxDesigns)
    throw new HttpError(402, `Your ${ent.planName} plan allows ${ent.limits.maxDesigns} saved designs. Delete some or upgrade your plan.`, "LIMIT_DESIGNS");
}

/** One of the user's designs (designs in the Trash don't count unless `trashed` is set). */
export async function getOwnedDesign(userId: string, id: string, trashed = false) {
  const d = await prisma.design.findFirst({ where: { id, userId, deletedAt: trashed ? { not: null } : null } });
  if (!d) throw new HttpError(404, "Design not found");
  return d;
}

export async function createDesign(userId: string, input: { title: string; format: string; data: DesignDoc; templateId?: string }) {
  const bytes = sizeOf(input.data);
  if (!rateLimit(`new-design:${userId}`, NEW_PER_HOUR, 60 * 60 * 1000).ok) throw new HttpError(429, "You've made a lot of designs in a short time. Please try again in a while.");
  return designsLock(userId, async () => {
    await assertCanCreateDesign(userId);
    await assertSpace(userId, bytes);
    const made = await prisma.design.create({
      data: {
        userId,
        title: input.title.slice(0, 120),
        format: input.format,
        width: input.data.width,
        height: input.data.height,
        data: input.data as unknown as Prisma.InputJsonValue,
        templateId: input.templateId,
      },
    });
    void onDesign(userId); // the first design is the last step of an invite
    return made;
  });
}

const SNAPSHOT_EVERY_MS = 5 * 60 * 1000;
const KEEP_VERSIONS = 20;

/**
 * Saves the design. The state being replaced is kept as a DesignVersion at most every 5 minutes
 * (always when `keepCurrent` is set, e.g. before restoring an old version); the latest 20 are kept.
 */
export async function saveDesign(userId: string, id: string, patch: { title?: string; data?: DesignDoc; brandTemplate?: boolean }, keepCurrent = false) {
  const existing = await getOwnedDesign(userId, id);
  // small designs can't fill anything, so an ordinary save doesn't have to add everything up
  if (patch.data && sizeOf(patch.data) > MB / 4) await assertSpace(userId, sizeOf(patch.data));
  const nextVersion = patch.data ? existing.version + 1 : existing.version;
  const updated = await prisma.design.update({
    where: { id },
    data: {
      ...(patch.title ? { title: patch.title.slice(0, 120) } : {}),
      ...(patch.brandTemplate !== undefined ? { brandTemplate: patch.brandTemplate } : {}),
      // marking a design isn't a change to it: it keeps its place in the list
      ...(patch.brandTemplate !== undefined && !patch.title && !patch.data ? { updatedAt: existing.updatedAt } : {}),
      ...(patch.data ? { data: patch.data as unknown as Prisma.InputJsonValue, width: patch.data.width, height: patch.data.height, version: nextVersion } : {}),
    },
  });
  if (patch.data) {
    const last = await prisma.designVersion.findFirst({ where: { designId: id }, orderBy: { version: "desc" } });
    if (keepCurrent || !last || Date.now() - last.createdAt.getTime() > SNAPSHOT_EVERY_MS) {
      await prisma.designVersion.create({ data: { designId: id, version: nextVersion, data: existing.data as Prisma.InputJsonValue, createdAt: existing.updatedAt } });
      const old = await prisma.designVersion.findMany({ where: { designId: id }, orderBy: { version: "desc" }, skip: KEEP_VERSIONS, select: { id: true } });
      if (old.length) await prisma.designVersion.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
    }
  }
  return updated;
}

/* ---------- Trash ---------- */

/** Days a deleted design stays in the Trash before it is removed for good. */
export const TRASH_DAYS = 30;

export async function trashDesign(userId: string, id: string) {
  const d = await getOwnedDesign(userId, id);
  // keep updatedAt, so a restored design goes back to its old place in the list
  await prisma.design.update({ where: { id: d.id }, data: { deletedAt: new Date(), updatedAt: d.updatedAt } });
  await deleteForGood(await prisma.design.findMany({ where: { userId, deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, skip: TRASH_MAX, take: 50, select: { id: true, thumbnailUrl: true } }));
}

export async function restoreDesign(userId: string, id: string) {
  await designsLock(userId, async () => {
    const d = await getOwnedDesign(userId, id, true);
    await assertCanCreateDesign(userId); // the plan's design limit also applies to restored designs
    await prisma.design.update({ where: { id: d.id }, data: { deletedAt: null, updatedAt: d.updatedAt } });
  });
}

async function deleteForGood(designs: { id: string; thumbnailUrl: string | null }[]) {
  if (!designs.length) return 0;
  // deletedAt is checked again, so a design restored in the meantime is never removed
  const ids = designs.map((d) => d.id);
  const r = await prisma.design.deleteMany({ where: { id: { in: ids }, deletedAt: { not: null } } });
  const left = new Set((await prisma.design.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((d) => d.id));
  for (const d of designs) if (!left.has(d.id) && d.thumbnailUrl?.startsWith("/uploads/")) await storage.remove(d.thumbnailUrl.replace("/uploads/", ""));
  return r.count;
}

/** Permanently removes one trashed design, or the user's whole Trash when no id is given. */
export async function emptyTrash(userId: string, id?: string) {
  if (id) await getOwnedDesign(userId, id, true);
  return deleteForGood(await prisma.design.findMany({ where: { userId, deletedAt: { not: null }, ...(id ? { id } : {}) }, select: { id: true, thumbnailUrl: true } }));
}

/** Hourly job: removes designs that have been in the Trash for more than TRASH_DAYS. */
export async function purgeOldTrash() {
  const before = new Date(Date.now() - TRASH_DAYS * 86_400_000);
  return deleteForGood(await prisma.design.findMany({ where: { deletedAt: { lt: before } }, take: 200, select: { id: true, thumbnailUrl: true } }));
}
