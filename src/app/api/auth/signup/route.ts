import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { signupSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getFlags } from "@/lib/settings";
import { mailConfigured } from "@/lib/mail";
import { CODE_TTL_MINUTES, createAccount, hashCode, newCode, sendSignupCode } from "@/lib/signup-code";

/**
 * Step 1 of sign-up: checks the details and emails a 6-digit code (step 2 is /api/auth/signup/verify).
 * Calling it again for the same email sends a fresh code ("Resend code").
 * Without email set up (SMTP), the account is created straight away as before, so sign-ups never get stuck.
 */
export const POST = handler(async (req: Request) => {
  const ip = clientIp(req);
  const rl = rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000);
  if (!rl.ok) throw new HttpError(429, "Too many sign-up attempts. Please try again later.");
  if (!(await getFlags()).signupsOpen) throw new HttpError(403, "New sign-ups are temporarily closed.");
  const body = await parseBody(req, signupSchema);
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) throw new HttpError(409, "An account with this email already exists. Try logging in.");
  const passwordHash = await hashPassword(body.password);

  if (!mailConfigured()) {
    const user = await createAccount({ email: body.email, name: body.name, passwordHash });
    return ok({ user: { id: user.id, name: user.name, email: user.email } }, { status: 201 });
  }

  if (!rateLimit(`signup-code:${body.email}`, 5, 60 * 60 * 1000).ok) throw new HttpError(429, "We've sent several codes to this email. Please wait a while, or check your spam folder.");
  const code = newCode();
  const data = { name: body.name, passwordHash, codeHash: hashCode(body.email, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000), ip };
  await prisma.signupCode.upsert({ where: { email: body.email }, create: { email: body.email, ...data }, update: { ...data, sends: { increment: 1 } } });
  const sent = await sendSignupCode(body.email, body.name, code);
  if (!sent) throw new HttpError(502, "We couldn't send the code email just now. Please try again in a minute.");
  return ok({ verify: true, email: body.email });
});
