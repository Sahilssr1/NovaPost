import { apiUser, handler, ok } from "@/lib/http";
import { restoreDesign } from "@/lib/designs";

/** Takes a design out of the Trash. */
export const POST = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  await restoreDesign(user.id, (await params).id);
  return ok({ ok: true });
});
