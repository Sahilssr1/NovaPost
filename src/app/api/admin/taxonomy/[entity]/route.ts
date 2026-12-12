import { HttpError, apiAdmin, apiStaff, handler, ok, parseBody } from "@/lib/http";
import { ENTITIES, isEntity, normalise } from "@/lib/admin-entities";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ entity: string }> };

export const GET = handler(async (_req: Request, { params }: Ctx) => {
  await apiStaff();
  const { entity } = await params;
  if (!isEntity(entity)) throw new HttpError(404, "Unknown entity");
  const cfg = ENTITIES[entity];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items = await (cfg.delegate() as any).findMany({ orderBy: cfg.orderBy, ...(cfg.withCount ? { include: { _count: { select: { templates: true } } } } : {}) });
  return ok({ items });
});

export const POST = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiAdmin();
  const { entity } = await params;
  if (!isEntity(entity)) throw new HttpError(404, "Unknown entity");
  const cfg = ENTITIES[entity];
  const data = normalise(entity, (await parseBody(req, cfg.schema)) as Record<string, unknown>);
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const item = await (cfg.delegate() as any).create({ data });
    await logActivity(user.id, `admin.${entity}.create`, entity, String(item[cfg.idField]));
    return ok({ item }, { status: 201 });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new HttpError(409, "An item with this code/slug already exists.");
    throw e;
  }
});
