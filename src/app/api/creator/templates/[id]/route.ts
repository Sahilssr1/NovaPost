import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { logActivity } from "@/lib/activity";

/** Withdraw a submission that is still waiting for review, or remove a rejected one. */
export const DELETE = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const t = await prisma.template.findFirst({ where: { id: (await params).id, createdById: user.id }, select: { id: true, status: true, title: true } });
  if (!t) throw new HttpError(404, "Template not found");
  if (t.status !== "PENDING_REVIEW" && t.status !== "REJECTED") throw new HttpError(400, "Live templates can't be removed here. Contact support to take one down.");
  await prisma.template.delete({ where: { id: t.id } });
  await logActivity(user.id, "creator.withdraw", "template", t.id, { title: t.title });
  return ok({ ok: true });
});
