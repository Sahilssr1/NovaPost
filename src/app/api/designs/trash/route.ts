import { apiUser, handler, ok } from "@/lib/http";
import { emptyTrash } from "@/lib/designs";

/** Empty the Trash: permanently removes every design in it. */
export const DELETE = handler(async () => {
  const user = await apiUser();
  return ok({ removed: await emptyTrash(user.id) });
});
