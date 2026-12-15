import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { emailSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { appUrl } from "@/lib/site-url";
import { emailLayout, escapeHtml, sendMail } from "@/lib/mail";
import { RESET_TTL_MINUTES, hashResetToken, newResetToken } from "@/lib/password-reset";
import { logActivity } from "@/lib/activity";

/**
 * Sends a password reset link. Always answers the same way, so it can't be
 * used to find out which emails have accounts.
 */
export const POST = handler(async (req: Request) => {
  const { email } = await parseBody(req, z.object({ email: emailSchema }));
  const ip = clientIp(req);
  if (!rateLimit(`forgot:ip:${ip}`, 10, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many requests. Please try again in a while.");
  const done = ok({ ok: true });
  if (!rateLimit(`forgot:email:${email}`, 3, 60 * 60 * 1000).ok) return done; // quietly cap emails per address

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, status: true } });
  if (!user || user.status !== "ACTIVE") return done;

  const token = newResetToken();
  await prisma.$transaction([
    // only the newest link works
    prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordReset.create({
      data: { userId: user.id, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000), ip },
    }),
  ]);

  const url = `${appUrl()}/reset-password?token=${token}`;
  const first = user.name.split(/\s+/)[0] || "there";
  await sendMail({
    to: user.email,
    subject: "Reset your Kalavix password",
    text: `Hi ${first},\n\nWe got a request to reset the password for your Kalavix account.\n\nSet a new password here (the link works once and expires in ${RESET_TTL_MINUTES} minutes):\n${url}\n\nIf you didn't ask for this, you can ignore this email. Your password won't change.\n\n— Kalavix`,
    html: emailLayout({
      heading: "Reset your password",
      intro: `Hi ${escapeHtml(first)},<br>We got a request to reset the password for your Kalavix account. Tap the button to choose a new one.`,
      button: { label: "Set a new password", url },
      after: `This link works once and expires in ${RESET_TTL_MINUTES} minutes.<br>If you didn't ask for this, you can ignore this email. Your password won't change.<br><br>Button not working? Copy this link:<br><span style="word-break:break-all;color:#7955E9">${escapeHtml(url)}</span>`,
    }),
  });
  await logActivity(user.id, "user.password.reset_requested", "user", user.id);
  return done;
});
