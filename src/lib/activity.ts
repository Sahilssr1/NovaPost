import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

export async function logActivity(userId: string | null, action: string, entityType?: string, entityId?: string, meta?: Record<string, unknown>) {
  try {
    await prisma.activityLog.create({ data: { userId, action, entityType, entityId, meta: meta as Prisma.InputJsonValue | undefined } });
  } catch (e) {
    console.warn("activity log failed", e);
  }
}
