import { z } from "zod";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { PROGRAMS } from "@/lib/referral/rules";
import { rangeSchema, series } from "@/lib/referral/stats";

/** The numbers of the signed-in user's own link for a time range. */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const raw = await parseBody(req, z.object({ program: z.enum(PROGRAMS), range: rangeSchema }));
  return ok(await series({ program: raw.program, userId: user.id }, raw.range));
});
