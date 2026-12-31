import { z } from "zod";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { PROGRAMS } from "@/lib/referral/rules";
import { adminOverview, rangeSchema } from "@/lib/referral/stats";

export const POST = handler(async (req: Request) => {
  await apiAdmin();
  const b = await parseBody(req, z.object({ program: z.enum(["", ...PROGRAMS]).default(""), range: rangeSchema }));
  return ok(await adminOverview(b.range, b.program || undefined));
});
