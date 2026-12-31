import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { list, viewQuery } from "@/lib/referral/admin";

/** One page of a list in Admin → Referrals & affiliates. */
export const POST = handler(async (req: Request) => {
  await apiAdmin();
  return ok(await list(await parseBody(req, viewQuery)));
});
