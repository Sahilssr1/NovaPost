import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { getWallet } from "./credits";
import { startSession } from "./auth";
import { logActivity } from "./activity";
import { escapeHtml, sendMail } from "./mail";
import { appUrl } from "./site-url";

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
  const first = name.split(/\s+/)[0] || "there";
  const site = appUrl();
  const html = `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Helvetica,Arial,sans-serif;color:#344054">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 0 18px 4px"><a href="${site}" style="text-decoration:none"><img src="${site}/email-assets/logo" width="180" height="48" alt="Kalavix" style="display:block;border:0"></a></td></tr>
<tr><td><a href="${site}/templates" style="text-decoration:none"><img src="${site}/email-assets/banner" width="600" height="220" alt="Kalavix: design posts that bring customers" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:12px"></a></td></tr>
<tr><td style="padding:26px 24px 0">
  <p style="margin:0;font-size:22px;font-weight:bold;color:#101828">Dear ${escapeHtml(first)},</p>
  <p style="margin:20px 0 6px;font-size:16px;line-height:1.5">Your One-Time Password (OTP) to create your Kalavix account is:</p>
  <p style="margin:0;font-size:26px;font-weight:bold;letter-spacing:1px;color:#101828">${code}</p>
  <p style="margin:22px 0 0;font-size:17px;line-height:1.5;font-weight:bold;font-style:italic;color:#5B3BD6">This OTP is valid for the next ${CODE_TTL_MINUTES} minutes. Please do not share it with anyone.</p>
  <p style="margin:22px 0 0;font-size:15px;line-height:1.6">Thank you for choosing Kalavix. Make festival wishes, shop offers and invites in minutes, with your own logo and number, in Hindi and English.</p>
  <p style="margin:18px 0 0;font-size:14px;line-height:1.6;color:#667085">If you didn't try to sign up, you can ignore this email. No account is created without the OTP.</p>
</td></tr>
<tr><td style="padding:28px 24px 0"><div style="border-top:1px solid #EAECF0;padding-top:16px;font-size:12px;line-height:1.6;color:#98A2B3">Kalavix · Design posts, festival wishes &amp; business creatives<br>This message was sent to ${escapeHtml(email)}.</div></td></tr>
</table></td></tr></table></body></html>`;
  return sendMail({
    to: email,
    subject: `${code} is your OTP to sign up on Kalavix`,
    text: `Dear ${first},\n\nYour One-Time Password (OTP) to create your Kalavix account is: ${code}\n\nThis OTP is valid for the next ${CODE_TTL_MINUTES} minutes. Please do not share it with anyone.\n\nIf you didn't try to sign up, you can ignore this email.\n\nKalavix`,
    html,
  });
}

/** Creates the account (with the starter brand kit and welcome credits) and logs the browser in. */
export async function createAccount(input: { email: string; name: string; passwordHash: string }) {
  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash: input.passwordHash,
      profile: { create: {} },
      brandKits: { create: { name: "My Brand", isDefault: true, colors: ["#7955E9", "#FF6B4A", "#FFD447"], fonts: { heading: "Bricolage Grotesque", body: "Poppins" }, socials: {} } },
    },
  });
  await getWallet(user.id).catch(() => null); // welcome credits right away
  await startSession(user);
  await logActivity(user.id, "user.signup", "user", user.id);
  return user;
}
