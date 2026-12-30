import { z } from "zod";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { emptyTrash, getOwnedDesign, saveDesign, trashDesign } from "@/lib/designs";
import { designDocSchema } from "@/lib/design/types";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const d = await getOwnedDesign(user.id, (await params).id);
  return ok({ design: d });
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ title: z.string().trim().min(1).max(120).optional(), data: designDocSchema.optional(), brandTemplate: z.boolean().optional() }));
  const d = await saveDesign(user.id, (await params).id, body);
  return ok({ design: { id: d.id, version: d.version, updatedAt: d.updatedAt, title: d.title } });
});

/** Moves the design to the Trash; with ?forever=1 removes a design that is already in the Trash. */
export const DELETE = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiUser();
  const { id } = await params;
  if (new URL(req.url).searchParams.get("forever") === "1") await emptyTrash(user.id, id);
  else await trashDesign(user.id, id);
  return ok({ ok: true });
});
