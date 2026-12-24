import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { getOwnedDesign } from "@/lib/designs";
import { designDocSchema } from "@/lib/design/types";
import { iconNamesIn } from "@/lib/design/svg";
import { getIcons } from "@/lib/icons";

/** One saved version, with the icons it uses, for the preview in Version history. */
export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string; versionId: string }> }) => {
  const user = await apiUser();
  const { id, versionId } = await params;
  const d = await getOwnedDesign(user.id, id);
  const v = await prisma.designVersion.findFirst({ where: { id: versionId, designId: d.id } });
  if (!v) throw new HttpError(404, "Version not found");
  const data = designDocSchema.parse(v.data);
  return ok({ data, icons: await getIcons(iconNamesIn(data)) });
});
