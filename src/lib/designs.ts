import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { HttpError } from "./http";
import { getEntitlements } from "./plans";
import type { DesignDoc } from "./design/types";

export async function assertCanCreateDesign(userId: string) {
  const ent = await getEntitlements(userId);
  if (ent.limits.maxDesigns < 0) return;
  const count = await prisma.design.count({ where: { userId } });
  if (count >= ent.limits.maxDesigns)
    throw new HttpError(402, `Your ${ent.planName} plan allows ${ent.limits.maxDesigns} saved designs. Delete some or upgrade your plan.`, "LIMIT_DESIGNS");
}

export async function getOwnedDesign(userId: string, id: string) {
  const d = await prisma.design.findFirst({ where: { id, userId } });
  if (!d) throw new HttpError(404, "Design not found");
  return d;
}

export async function createDesign(userId: string, input: { title: string; format: string; data: DesignDoc; templateId?: string }) {
  await assertCanCreateDesign(userId);
  return prisma.design.create({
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
}

const SNAPSHOT_EVERY_MS = 5 * 60 * 1000;
const KEEP_VERSIONS = 20;

/** Saves the design; snapshots a DesignVersion at most every 5 minutes, keeping the latest 20. */
export async function saveDesign(userId: string, id: string, patch: { title?: string; data?: DesignDoc }) {
  const existing = await getOwnedDesign(userId, id);
  const nextVersion = patch.data ? existing.version + 1 : existing.version;
  const updated = await prisma.design.update({
    where: { id },
    data: {
      ...(patch.title ? { title: patch.title.slice(0, 120) } : {}),
      ...(patch.data ? { data: patch.data as unknown as Prisma.InputJsonValue, width: patch.data.width, height: patch.data.height, version: nextVersion } : {}),
    },
  });
  if (patch.data) {
    const last = await prisma.designVersion.findFirst({ where: { designId: id }, orderBy: { version: "desc" } });
    if (!last || Date.now() - last.createdAt.getTime() > SNAPSHOT_EVERY_MS) {
      await prisma.designVersion.create({ data: { designId: id, version: nextVersion, data: existing.data as Prisma.InputJsonValue } });
      const old = await prisma.designVersion.findMany({ where: { designId: id }, orderBy: { version: "desc" }, skip: KEEP_VERSIONS, select: { id: true } });
      if (old.length) await prisma.designVersion.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
    }
  }
  return updated;
}
