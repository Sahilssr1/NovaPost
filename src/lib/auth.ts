import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_TTL_SECONDS, sessionCookieName, signSession, verifySession } from "./session";
import { isAdminHost } from "./admin-host";
import { isRevoked } from "./revoked";

export type CurrentUser = { id: string; email: string; name: string; role: "USER" | "EDITOR" | "ADMIN"; locale: string };

/**
 * e.g. ".kalavix.in": the customer login cookie covers the main site and its subdomains.
 * The admin subdomain ignores it and uses its own login (see ADMIN_SESSION_COOKIE).
 */
const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN?.trim() || undefined;

/** True when this request came in on the admin subdomain (admin.kalavix.in). */
export async function onAdminHost(): Promise<boolean> {
  const h = await headers();
  return isAdminHost(h.get("x-forwarded-host") ?? h.get("host"));
}

export { hashPassword, verifyPassword } from "./password";

/** Name, value and options of a fresh session cookie (for responses built by hand, e.g. redirects). */
export async function sessionCookie(user: { id: string; role: string; name: string }, admin = false) {
  const token = await signSession({ sub: user.id, role: user.role as CurrentUser["role"], name: user.name });
  return {
    name: sessionCookieName(admin),
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
      // the admin login stays on the admin subdomain only
      ...(COOKIE_DOMAIN && !admin ? { domain: COOKIE_DOMAIN } : {}),
    },
  };
}

export async function startSession(user: { id: string; role: string; name: string }) {
  const c = await sessionCookie(user, await onAdminHost());
  (await cookies()).set(c.name, c.value, c.options);
}

/**
 * Set-Cookie headers that log the browser out. Two are needed when a shared
 * COOKIE_DOMAIN is used: one for the shared cookie and one for any older
 * cookie set for this host only (the cookie store can only hold one per name).
 */
export function clearSessionHeaders(admin = false): string[] {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const base = `${sessionCookieName(admin)}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${secure}`;
  return COOKIE_DOMAIN && !admin ? [base, `${base}; Domain=${COOKIE_DOMAIN}`] : [base];
}

/** Reads the session cookie and re-checks the user in the DB (role/suspension changes apply immediately). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(sessionCookieName(await onAdminHost()))?.value;
  const session = await verifySession(token);
  if (!token || !session) return null;
  const [user, revoked] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.sub }, select: { id: true, email: true, name: true, role: true, status: true, locale: true, sessionsValidAfter: true } }),
    isRevoked(token),
  ]);
  if (!user || user.status !== "ACTIVE" || revoked) return null;
  // logged out by a password reset/change on another device
  if (user.sessionsValidAfter && (session.iat ?? 0) * 1000 < user.sessionsValidAfter.getTime()) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role as CurrentUser["role"], locale: user.locale };
}

export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN" && user.role !== "EDITOR") redirect("/dashboard");
  return user;
}

/** Admin-only pages (users, billing, catalogue, settings); editors go back to the admin overview. */
export async function requireFullAdmin(): Promise<CurrentUser> {
  const user = await requireAdmin();
  if (user.role !== "ADMIN") redirect("/admin");
  return user;
}

export const isStaff = (u: CurrentUser | null) => !!u && (u.role === "ADMIN" || u.role === "EDITOR");

/**
 * Signs out every other device (sessions issued before now stop working) and
 * gives this browser a fresh session. Used after a password reset or change.
 */
export async function restartSessions(user: { id: string; role: string; name: string }) {
  const now = new Date(Math.floor(Date.now() / 1000) * 1000); // JWT iat has 1-second precision
  await prisma.user.update({ where: { id: user.id }, data: { sessionsValidAfter: now } });
  await startSession(user);
}
