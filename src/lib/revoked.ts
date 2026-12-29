import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "./db";
import { SESSION_TTL_SECONDS, verifySession } from "./session";

/**
 * "Log out" also ends the login on the server. The browser forgets its cookie, but a copy of it (taken from a shared
 * computer, for example) would otherwise keep working for up to 30 days.
 */
const idOf = (token: string) => createHash("sha256").update(token).digest("hex");

export async function revokeSession(token: string | undefined) {
  const s = await verifySession(token);
  if (!token || !s) return;
  const expiresAt = new Date(((s.iat ?? Math.floor(Date.now() / 1000)) + SESSION_TTL_SECONDS) * 1000);
  await prisma.revokedSession.upsert({ where: { id: idOf(token) }, update: {}, create: { id: idOf(token), expiresAt } });
}

export async function isRevoked(token: string) {
  return !!(await prisma.revokedSession.findUnique({ where: { id: idOf(token) }, select: { id: true } }).catch((e) => {
    console.error("[session] log-out list not readable:", (e as Error).message);
    return null;
  }));
}

/** Hourly job: a login that has run out by itself needs no entry any more. */
export const forgetOldRevoked = () => prisma.revokedSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
