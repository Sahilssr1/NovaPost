import { apiUser, handler, HttpError, ok } from "@/lib/http";
import { prisma } from "@/lib/db";
import { createDesign } from "@/lib/designs";
import { designDocSchema } from "@/lib/design/types";
import { SHARED_MARK } from "@/lib/design/pictures";

/** "Make a copy" on a shared view link: puts an editable copy of the design in the visitor's account. */
export const POST = handler(async (_req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const user = await apiUser();
  const { token } = await params;
  const d = await prisma.design.findFirst({ where: { shareToken: token, shared: true, deletedAt: null } });
  if (!d) throw new HttpError(404, "This link is no longer shared.");
  const data = designDocSchema.parse(d.data);
  // remembered so a creator can't submit someone else's design as their own
  if (d.userId !== user.id) for (const p of data.pages) p.templateId ??= `${SHARED_MARK}${d.id}`;
  const copy = await createDesign(user.id, { title: `${d.title} (copy)`.slice(0, 120), format: d.format, data, templateId: d.templateId ?? undefined });
  return ok({ design: { id: copy.id } }, { status: 201 });
});
