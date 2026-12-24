import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { getOwnedDesign, saveDesign } from "@/lib/designs";
import { designDocSchema } from "@/lib/design/types";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  const versions = await prisma.designVersion.findMany({ where: { designId: d.id }, orderBy: { version: "desc" }, select: { id: true, version: true, createdAt: true } });
  return ok({ versions });
});

/** Restore a version (what the design looks like now is kept as a version first). */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  const { versionId } = await parseBody(req, z.object({ versionId: z.string() }));
  const v = await prisma.designVersion.findFirst({ where: { id: versionId, designId: d.id } });
  if (!v) throw new HttpError(404, "Version not found");
  const data = designDocSchema.parse(v.data);
  await saveDesign(user.id, d.id, { data }, true);
  return ok({ data });
});
