import { z } from "zod";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { getCreditConfig, setCreditConfig } from "@/lib/credits";
import { logActivity } from "@/lib/activity";

const n = z.number().int().min(0).max(1000);

export const GET = handler(async () => {
  await apiAdmin();
  return ok({ config: await getCreditConfig() });
});

/** Credit prices and the welcome bonus. */
export const PATCH = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const patch = await parseBody(req, z.object({ signupBonus: n, standard: n, hd: n, premium: n, exclusive: n, corporate: n, transparent: n, video: n, removeBg: n, freeRedownloadHours: z.number().int().min(0).max(720) }).partial());
  const config = await setCreditConfig(patch);
  await logActivity(admin.id, "admin.credits.config", undefined, undefined, patch);
  return ok({ config });
});
