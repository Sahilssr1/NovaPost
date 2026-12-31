import { randomBytes } from "node:crypto";
import { sendWelcomeEmail } from "@/lib/welcome-email";
import { getWallet } from "@/lib/credits";
import { welcomeKey, welcomeUsed } from "@/lib/welcome-credits";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { prisma } from "@/lib/db";
import { KIT_COLORS, KIT_FONTS } from "@/lib/brand";
import { hashPassword, sessionCookie } from "@/lib/auth";
import { getFlags } from "@/lib/settings";
import { logActivity } from "@/lib/activity";
import { NOTICE_VERSION } from "@/lib/privacy";
import { cleanName } from "@/lib/person-name";
import { withLock } from "@/lib/lock";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { afterSignup, rememberDevice } from "@/lib/referral/signup";
import { onVerified } from "@/lib/referral/engine";
import { GOOGLE_STATE_COOKIE, appUrl, googleConfigured, googleRedirectUri, safeNext } from "@/lib/google";

const GOOGLE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Step 2: Google sends the visitor back here with a one-time code. */
export async function GET(req: Request) {
  const jar = await cookies();
  const fail = (code: string) => {
    const res = NextResponse.redirect(`${appUrl()}/login?error=${code}`);
    res.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
    return res;
  };
  if (!googleConfigured()) return fail("google_off");
  if (!rateLimit(`google:${clientIp(req)}`, 150, 15 * 60 * 1000).ok) return fail("google_busy");

  const url = new URL(req.url);
  if (url.searchParams.get("error")) return fail("google_cancelled"); // closed the chooser / said no
  let saved: { state: string; verifier: string; next: string; consent?: boolean; invite?: string | null } | null = null;
  try { saved = JSON.parse(jar.get(GOOGLE_STATE_COOKIE)?.value ?? "null"); } catch { saved = null; }
  const code = url.searchParams.get("code");
  if (!saved || !code || url.searchParams.get("state") !== saved.state) return fail("google_expired");

  // Swap the code for Google's signed ID token
  let idToken: string | undefined;
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: googleRedirectUri(),
        grant_type: "authorization_code",
        code_verifier: saved.verifier,
      }),
    });
    idToken = ((await r.json()) as { id_token?: string }).id_token;
    if (!r.ok || !idToken) throw new Error(`token exchange ${r.status}`);
  } catch (e) {
    console.error("[google] token exchange failed", e);
    return fail("google_failed");
  }

  let email: string, name: string;
  try {
    const { payload } = await jwtVerify(idToken, GOOGLE_KEYS, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: process.env.GOOGLE_CLIENT_ID! });
    if (payload.email_verified !== true || typeof payload.email !== "string") return fail("google_unverified");
    email = payload.email.toLowerCase();
    name = (typeof payload.name === "string" && payload.name.trim()) || email.split("@")[0];
  } catch (e) {
    console.error("[google] id token invalid", e);
    return fail("google_failed");
  }

  // Same email = same account, whether it was made with a password or with Google
  let user = await prisma.user.findUnique({ where: { email } });
  let isNew = false;
  if (user && user.status !== "ACTIVE") return fail("suspended");
  if (!user) {
    if (!(await getFlags()).signupsOpen) return fail("signups_closed");
    // a new person who came from the log-in page hasn't seen the privacy notice yet: show it first
    if (!saved.consent) {
      const res = NextResponse.redirect(`${appUrl()}/signup?error=google_consent&next=${encodeURIComponent(safeNext(saved.next))}`);
      res.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
      return res;
    }
    const passwordHash = await hashPassword(randomBytes(32).toString("base64url")); // unusable; they sign in with Google
    user = await withLock(welcomeKey(email), async () => prisma.user.create({
      data: {
        email,
        name: cleanName(name, email.split("@")[0]),
        passwordHash,
        creditsInitialised: await welcomeUsed(email), // true = no welcome credits this time
        profile: { create: {} },
        brandKits: { create: { name: "My Brand", isDefault: true, colors: KIT_COLORS, fonts: KIT_FONTS, socials: {} } },
      },
    }));
    isNew = true;
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await logActivity(user.id, isNew ? "user.signup" : "user.login", "user", user.id, { via: "google" });
  if (isNew) await logActivity(user.id, "consent.given", "user", user.id, { notice: NOTICE_VERSION, adult: true, via: "google" });

  const res = NextResponse.redirect(`${appUrl()}${safeNext(saved.next)}`);
  res.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
  const wallet = await getWallet(user.id).catch(() => null); // welcome credits right away
  if (isNew) void sendWelcomeEmail({ email: user.email, name: user.name, credits: wallet?.total ?? 0 }); // in the background
  if (isNew) await afterSignup(user, { req, invite: saved.invite ?? null, verified: true, repeat: user.creditsInitialised });
  else {
    await rememberDevice(user.id, req);
    void onVerified(user.id); // Google checked the address
  }
  const session = await sessionCookie(user);
  res.cookies.set(session.name, session.value, session.options);
  return res;
}
