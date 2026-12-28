import { HttpError, apiAdmin, handler, ok, parsePatch } from "@/lib/http";
import { ENTITIES, isEntity, normalise } from "@/lib/admin-entities";
import { logActivity } from "@/lib/activity";
import { clearEmptied } from "@/lib/validation";

type Ctx = { params: Promise<{ entity: string; id: string }> };

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiAdmin();
  const { entity, id } = await params;
  if (!isEntity(entity)) throw new HttpError(404, "Unknown entity");
  const cfg = ENTITIES[entity];
  const data = clearEmptied(normalise(entity, (await parsePatch(req, cfg.schema)) as Record<string, unknown>));
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const item = await (cfg.delegate() as any).update({ where: { [cfg.idField]: id }, data });
    await logActivity(user.id, `admin.${entity}.update`, entity, id);
    return ok({ item });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2025") throw new HttpError(404, "Not found");
    if (code === "P2002") throw new HttpError(409, "An item with this code/slug already exists.");
    throw e;
  }
});

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  const user = await apiAdmin();
  const { entity, id } = await params;
  if (!isEntity(entity)) throw new HttpError(404, "Unknown entity");
  const cfg = ENTITIES[entity];
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (cfg.delegate() as any).delete({ where: { [cfg.idField]: id } });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2003" || code === "P2014") throw new HttpError(409, "This item is still in use (templates, subscriptions or assets reference it). Deactivate it instead.");
    if (code === "P2025") throw new HttpError(404, "Not found");
    throw e;
  }
  await logActivity(user.id, `admin.${entity}.delete`, entity, id);
  return ok({ ok: true });
});
