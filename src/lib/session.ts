import { SignJWT, jwtVerify } from "jose";

/** Edge-safe session token helpers (used by middleware and server code). */
export const SESSION_COOKIE = "np_session";
/**
 * The admin subdomain has its own login (a cookie for admin.kalavix.in only), so being logged in as a
 * customer on kalavix.in never replaces the admin login in the same browser, and the other way round.
 */
export const ADMIN_SESSION_COOKIE = "np_admin_session";
export const sessionCookieName = (onAdminHost: boolean) => (onAdminHost ? ADMIN_SESSION_COOKIE : SESSION_COOKIE);
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export type SessionPayload = { sub: string; role: "USER" | "EDITOR" | "ADMIN"; name: string; v: 1; iat?: number };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: Omit<SessionPayload, "v">): Promise<string> {
  return new SignJWT({ ...payload, v: 1 })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setJti(crypto.randomUUID()) // two logins in the same second must not get the same token: logging out ends one token
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
