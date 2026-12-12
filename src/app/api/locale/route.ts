import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { handler, ok, parseBody } from "@/lib/http";

export const POST = handler(async (req: Request) => {
  const { locale } = await parseBody(req, z.object({ locale: z.enum(["en", "hi"]) }));
  (await cookies()).set("np_lang", locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const user = await getCurrentUser();
  if (user) await prisma.user.update({ where: { id: user.id }, data: { locale } });
  return ok({ locale });
});
