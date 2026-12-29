import { prisma } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { HttpError, handler, ok } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/** One template. The editable design is only for people who are logged in (the editor's Templates panel); visitors see the preview picture. */
export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await getCurrentUser();
  const t = await prisma.template.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: { category: true, industry: true, festival: true, language: true, license: true, tags: { include: { tag: true } }, assets: { include: { asset: { include: { license: true } } } } },
  });
  if (!t || (t.status !== "PUBLISHED" && !isStaff(user))) throw new HttpError(404, "Template not found");
  const all = { ...t, tags: t.tags.map((x) => x.tag.name), assets: t.assets.map((a) => a.asset) };
  if (isStaff(user)) return ok({ template: all });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { design, createdById, reviewNote, submittedAt, variantOfId, variantKey, ...open } = all;
  if (!user) return ok({ template: open });
  if (!rateLimit(`template-design:${user.id}`, 300, 60 * 60 * 1000).ok) throw new HttpError(429, "You've opened a lot of templates in a short time. Please try again in a while.");
  return ok({ template: { ...open, design } });
});
