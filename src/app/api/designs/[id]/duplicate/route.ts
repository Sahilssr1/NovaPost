import { apiUser, handler, ok } from "@/lib/http";
import { createDesign, getOwnedDesign } from "@/lib/designs";
import { designDocSchema } from "@/lib/design/types";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  // ?use=1: a new design made from a brand template, so it isn't called a copy
  const use = new URL(req.url).searchParams.get("use") === "1";
  const copy = await createDesign(user.id, { title: use ? d.title : `${d.title} (copy)`, format: d.format, data: designDocSchema.parse(d.data), templateId: d.templateId ?? undefined });
  return ok({ design: { id: copy.id } }, { status: 201 });
});
