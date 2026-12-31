import { z } from "zod";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { requestWithdrawal } from "@/lib/referral/partners";

/** Asks for the whole available balance. The amount is worked out here, never sent by the browser. */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`withdraw:${user.id}`, 10, 3600_000).ok) throw new HttpError(429, "Too many attempts. Please try again in an hour.");
  const { program } = await parseBody(req, z.object({ program: z.enum(["AFFILIATE", "AMBASSADOR"]) }));
  const w = await requestWithdrawal(user.id, program);
  return ok({ id: w.id, amountPaise: w.amountPaise }, { status: 201 });
});
