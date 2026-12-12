import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiUser, handler, ok, parseBody } from "@/lib/http";

export const PATCH = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({
    name: z.string().trim().min(2).max(80).optional(),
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
