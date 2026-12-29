import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";
import { appUrl } from "./site-url";
import { emailLayout, escapeHtml, sendMail } from "./mail";
import { firstName } from "./person-name";

export const RESET_TTL_MINUTES = 30;
export const newResetToken = () => randomBytes(32).toString("base64url");
export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Accounts made with "Continue with Google" start with a random password that nobody knows.
 * False until the owner has set their own (Settings → Password, or "Forgot password?").
 */
export async function hasOwnPassword(userId: string): Promise<boolean> {
  const rows = await prisma.activityLog.findMany({ where: { userId, action: { in: ["user.signup", "user.password.change", "user.password.reset"] } }, select: { action: true, meta: true } });
  const viaGoogle = rows.some((r) => r.action === "user.signup" && (r.meta as { via?: string } | null)?.via === "google");
  return !viaGoogle || rows.some((r) => r.action !== "user.signup");
}

/**
 * Emails a one-time link to choose a password; only the newest link works. Returns false when the email couldn't be sent.
 * `first` = the account has no password yet (it was made with Google), so the email says "set" instead of "reset".
 */
export async function sendPasswordLink(user: { id: string; name: string; email: string }, { ip, first = false }: { ip: string; first?: boolean }): Promise<boolean> {
  const token = newResetToken();
  await prisma.$transaction([
    prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordReset.create({
      data: { userId: user.id, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000), ip },
    }),
  ]);

  const url = `${appUrl()}/reset-password?token=${token}`;
  const name = firstName(user.name);
  const why = first
    ? "You asked to add a password to your Kalavix account. After that you can log in with your email and password, or with Google as before."
    : "We got a request to reset the password for your Kalavix account.";
  const ignore = first ? "If you didn't ask for this, you can ignore this email. Nothing will change." : "If you didn't ask for this, you can ignore this email. Your password won't change.";
  return sendMail({
    to: user.email,
    subject: first ? "Set a password for your Kalavix account" : "Reset your Kalavix password",
    text: `Hi ${name},\n\n${why}\n\nSet a new password here (the link works once and expires in ${RESET_TTL_MINUTES} minutes):\n${url}\n\n${ignore}\n\n— Kalavix`,
    html: emailLayout({
      heading: first ? "Set your password" : "Reset your password",
      intro: `Hi ${escapeHtml(name)},<br>${why} Tap the button to choose ${first ? "one" : "a new one"}.`,
      button: { label: first ? "Set my password" : "Set a new password", url },
      after: `This link works once and expires in ${RESET_TTL_MINUTES} minutes.<br>${ignore}<br><br>Button not working? Copy this link:<br><span style="word-break:break-all;color:#7955E9">${escapeHtml(url)}</span>`,
    }),
  });
}
