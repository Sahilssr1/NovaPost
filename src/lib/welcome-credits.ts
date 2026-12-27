import "server-only";
import { createHmac } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

/**
 * The free welcome credits are given once per email address, also after the account was deleted.
 * A deleted account no longer holds its email, so deleting leaves only a keyed hash of it in the activity
 * log (not linked to any account): the address can't be read back from it, only compared at sign-up.
 */
export const WELCOME_USED = "credits.welcome-used";

const emailHash = (email: string) =>
  createHmac("sha256", process.env.AUTH_SECRET || "kalavix-dev-secret").update(`welcome:${email.trim().toLowerCase()}`).digest("hex");

/** Call while deleting an account that already got its welcome credits. */
export const rememberWelcomeUsed = (email: string): Prisma.ActivityLogUncheckedCreateInput => ({ userId: null, action: WELCOME_USED, entityType: "emailHash", entityId: emailHash(email) });

/** True when an earlier, deleted account with this email already got the welcome credits. */
export async function welcomeUsed(email: string) {
  return (await prisma.activityLog.count({ where: { action: WELCOME_USED, entityId: emailHash(email) } })) > 0;
}
