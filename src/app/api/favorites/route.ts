import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";

export const GET = handler(async () => {
  const user = await apiUser();
  const favs = await prisma.favorite.findMany({ where: { userId: user.id }, select: { templateId: true } });
  return ok({ ids: favs.map((f) => f.templateId) });
});

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const { templateId } = await parseBody(req, z.object({ templateId: z.string().min(1).max(64) }));
  const t = await prisma.template.findUnique({ where: { id: templateId }, select: { id: true } });
  if (!t) throw new HttpError(404, "Template not found");
  const key = { userId_templateId: { userId: user.id, templateId } };
  const existing = await prisma.favorite.findUnique({ where: key });
  if (existing) {
    await prisma.favorite.delete({ where: key });
    return ok({ favorite: false });
  }
  await prisma.favorite.create({ data: { userId: user.id, templateId } });
  return ok({ favorite: true });
});
