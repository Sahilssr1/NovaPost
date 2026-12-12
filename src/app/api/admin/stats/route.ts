import { apiStaff, handler, ok } from "@/lib/http";
import { getAdminStats } from "@/lib/admin-stats";

export const GET = handler(async () => {
  await apiStaff();
  return ok(await getAdminStats());
});
