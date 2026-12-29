import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { clearSessionHeaders } from "@/lib/auth";
import { deleteAccount } from "@/lib/account-delete";
import { rateLimit } from "@/lib/rate-limit";
import { nameSchema } from "@/lib/validation";

export const PATCH = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({
    name: nameSchema.optional(),
    locale: z.enum(["en", "hi"]).optional(),
    phone: z.string().trim().max(20).optional(),
    company: z.string().trim().max(80).optional(),
    jobRole: z.string().trim().max(60).optional(),
  }));
  const { phone, company, jobRole, ...u } = body;
  await prisma.user.update({
    where: { id: user.id },
    data: { ...u, profile: { upsert: { create: { phone, company, jobRole }, update: { phone, company, jobRole } } } },
  });
  return ok({ ok: true });
});

/** Delete my account: the user types DELETE to confirm. Logs them out on this device (others stop working too). */
export const DELETE = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`delete-account:${user.id}`, 5, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many attempts. Please try again later.");
  const { confirm } = await parseBody(req, z.object({ confirm: z.string().trim() }));
  if (confirm.toUpperCase() !== "DELETE") throw new HttpError(422, "Type DELETE to confirm.");
  await deleteAccount(user.id);
  const res = ok({ ok: true });
  for (const c of clearSessionHeaders()) res.headers.append("Set-Cookie", c);
  return res;
});
