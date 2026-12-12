import { prisma } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { HttpError, handler, ok } from "@/lib/http";

export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await getCurrentUser();
  const t = await prisma.template.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: { category: true, industry: true, festival: true, language: true, license: true, tags: { include: { tag: true } }, assets: { include: { asset: { include: { license: true } } } } },
  });
  if (!t || (t.status !== "PUBLISHED" && !isStaff(user))) throw new HttpError(404, "Template not found");
  return ok({ template: { ...t, tags: t.tags.map((x) => x.tag.name), assets: t.assets.map((a) => a.asset) } });
});
