import { prisma } from "@/lib/db";
import { getWallet } from "@/lib/credits";
import { hashPassword, startSession } from "@/lib/auth";
import { HttpError, handler, ok, parseBody } from "@/lib/http";
import { signupSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getFlags } from "@/lib/settings";
import { logActivity } from "@/lib/activity";

export const POST = handler(async (req: Request) => {
  const rl = rateLimit(`signup:${clientIp(req)}`, 10, 60 * 60 * 1000);
  if (!rl.ok) throw new HttpError(429, "Too many sign-up attempts. Please try again later.");
  if (!(await getFlags()).signupsOpen) throw new HttpError(403, "New sign-ups are temporarily closed.");
  const body = await parseBody(req, signupSchema);
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) throw new HttpError(409, "An account with this email already exists. Try logging in.");
  const user = await prisma.user.create({
    data: {
      email: body.email,
      name: body.name,
      passwordHash: await hashPassword(body.password),
      profile: { create: {} },
      brandKits: { create: { name: "My Brand", isDefault: true, colors: ["#7955E9", "#FF6B4A", "#FFD447"], fonts: { heading: "Bricolage Grotesque", body: "Poppins" }, socials: {} } },
    },
  });
  await getWallet(user.id).catch(() => null); // welcome credits right away
  await startSession(user);
  await logActivity(user.id, "user.signup", "user", user.id);
  return ok({ user: { id: user.id, name: user.name, email: user.email } }, { status: 201 });
});
