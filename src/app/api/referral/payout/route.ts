import { z } from "zod";
import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { savePayout } from "@/lib/referral/partners";
import { payoutSchema } from "@/lib/referral/rules";

/** Where a partner's money goes. The details are encrypted and never sent back to the browser. */
export const PUT = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`payout-details:${user.id}`, 10, 3600_000).ok) throw new HttpError(429, "Too many attempts. Please try again in an hour.");
  const raw = await req.json().catch(() => null);
  const { program } = z.object({ program: z.enum(["AFFILIATE", "AMBASSADOR"]) }).parse(raw);
  return ok({ hint: await savePayout(user.id, program, payoutSchema.parse(raw)) });
});
