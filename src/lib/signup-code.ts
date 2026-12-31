import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { KIT_COLORS, KIT_FONTS } from "./brand";
import { getWallet } from "./credits";
import { startSession } from "./auth";
import { logActivity } from "./activity";
import { escapeHtml, sendMail } from "./mail";
import { brandedEmail } from "./email-brand";
import { sendWelcomeEmail } from "./welcome-email";
import { welcomeKey, welcomeUsed } from "./welcome-credits";
import { firstName } from "./person-name";
import { withLock } from "./lock";
import { NOTICE_VERSION } from "./privacy";
import { afterSignup } from "./referral/signup";

/** Sign-up with an email code: the account is only created once the 6-digit code from the email is entered. */
export const CODE_TTL_MINUTES = 15;
export const MAX_ATTEMPTS = 5;

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** keyed hash, so a copied database row can't be used to work the code out */
export const hashCode = (email: string, code: string) =>
  createHmac("sha256", process.env.AUTH_SECRET || "kalavix-dev-secret").update(`signup:${email}:${code}`).digest("hex");

export function codeMatches(email: string, code: string, hash: string) {
  const a = Buffer.from(hashCode(email, code), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The code email: logo, branding banner, then the OTP as plain bold text (like College Vidya / Meta).
 * The subject and text state the code plainly as one 6-digit number, which lets Gmail show its own
 * "Copy code" card at the top (Gmail decides that itself; it also needs SPF/DKIM to pass for kalavix.in).
 */
export async function sendSignupCode(email: string, name: string, code: string) {
  const first = firstName(name);
  const html = brandedEmail({
    to: email,
    body: `<p style="margin:0;font-size:22px;font-weight:bold;color:#101828">Dear ${escapeHtml(first)},</p>
  <p style="margin:20px 0 6px;font-size:16px;line-height:1.5">Your One-Time Password (OTP) to create your Kalavix account is:</p>
  <p style="margin:0;font-size:26px;font-weight:bold;letter-spacing:1px;color:#101828">${code}</p>
  <p style="margin:22px 0 0;font-size:17px;line-height:1.5;font-weight:bold;font-style:italic;color:#5B3BD6">This OTP is valid for the next ${CODE_TTL_MINUTES} minutes. Please do not share it with anyone.</p>
  <p style="margin:22px 0 0;font-size:15px;line-height:1.6">Thank you for choosing Kalavix. Make festival wishes, shop offers and invites in minutes, with your own logo and number, in Hindi and English.</p>
  <p style="margin:18px 0 0;font-size:14px;line-height:1.6;color:#667085">If you didn't try to sign up, you can ignore this email. No account is created without the OTP.</p>`,
  });
  return sendMail({
    to: email,
    subject: `${code} is your OTP to sign up on Kalavix`,
    text: `Dear ${first},\n\nYour One-Time Password (OTP) to create your Kalavix account is: ${code}\n\nThis OTP is valid for the next ${CODE_TTL_MINUTES} minutes. Please do not share it with anyone.\n\nIf you didn't try to sign up, you can ignore this email.\n\nKalavix`,
    html,
  });
}

/** Hourly job: names, emails and internet addresses of sign-ups and password links that ran out more than a day ago aren't kept. */
export async function forgetOldCodes() {
  const before = { expiresAt: { lt: new Date(Date.now() - 86_400_000) } };
  await prisma.signupCode.deleteMany({ where: before });
  await prisma.passwordReset.deleteMany({ where: before });
}

/** Creates the account (with the starter brand kit and welcome credits) and logs the browser in. */
export async function createAccount(input: { email: string; name: string; passwordHash: string }, from: { req: Request; invite: string | null; verified: boolean }) {
  const user = await withLock(welcomeKey(input.email), async () => prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash: input.passwordHash,
      creditsInitialised: await welcomeUsed(input.email), // true = no welcome credits this time
      profile: { create: {} },
      brandKits: { create: { name: "My Brand", isDefault: true, colors: KIT_COLORS, fonts: KIT_FONTS, socials: {} } },
    },
  }));
  const wallet = await getWallet(user.id).catch(() => null); // welcome credits right away
  await afterSignup(user, { ...from, repeat: user.creditsInitialised });
  void sendWelcomeEmail({ email: user.email, name: user.name, credits: wallet?.total ?? 0 }); // in the background
  await startSession(user);
  await logActivity(user.id, "user.signup", "user", user.id);
  // the sign-up form can't be sent without the consent box (signupSchema)
  await logActivity(user.id, "consent.given", "user", user.id, { notice: NOTICE_VERSION, adult: true, via: "email" });
  return user;
}
