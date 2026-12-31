import { randomBytes, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { GOOGLE_STATE_COOKIE, appUrl, googleConfigured, googleRedirectUri, safeNext } from "@/lib/google";
import { inviteForSignup } from "@/lib/referral/signup";

/** Step 1: send the visitor to Google's account chooser. */
export async function GET(req: Request) {
  if (!googleConfigured()) return NextResponse.redirect(`${appUrl()}/login?error=google_off`);
  const asked = new URL(req.url).searchParams;
  const next = safeNext(asked.get("next"));
  const consent = asked.get("consent") === "1"; // the box on the sign-up page was ticked
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  const res = NextResponse.redirect(auth.toString());
  res.cookies.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, verifier, next, consent, invite: await inviteForSignup(asked.get("ref")) }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
}
