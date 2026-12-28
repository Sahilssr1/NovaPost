import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { emailSchema } from "@/lib/validation";
import { clientIp, giveBack, rateLimit } from "@/lib/rate-limit";
import { MAX_ATTEMPTS, codeMatches, createAccount } from "@/lib/signup-code";

/** Step 2 of sign-up: the 6-digit code from the email. Right code → the account is created and the browser logged in. */
export const POST = handler(async (req: Request) => {
  if (!rateLimit(`signup-verify:${clientIp(req)}`, 300, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many attempts. Please try again later.");
  const { email, code } = await parseBody(req, z.object({ email: emailSchema, code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }));
  const row = await prisma.signupCode.findUnique({ where: { email } });
  if (!row || row.expiresAt < new Date()) throw new HttpError(410, "This code has expired. Tap “Send a new code”.");
  if (row.attempts >= MAX_ATTEMPTS) throw new HttpError(429, "Too many wrong codes. Tap “Send a new code” to get another one.");
  if (!codeMatches(email, code, row.codeHash)) {
    const left = MAX_ATTEMPTS - row.attempts - 1;
    await prisma.signupCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    throw new HttpError(422, left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "That code isn't right. Tap “Send a new code” to get another one.");
  }
  await prisma.signupCode.delete({ where: { id: row.id } });
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw new HttpError(409, "An account with this email already exists. Try logging in.");
  const user = await createAccount({ email, name: row.name, passwordHash: row.passwordHash });
  if (row.ip) giveBack(`signup:${row.ip}`); // finished, so it no longer counts for that address
  return ok({ user: { id: user.id, name: user.name, email: user.email } }, { status: 201 });
});
