import { prisma } from "@/lib/db";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { billingSchema } from "@/lib/billing";

/** Saves what is printed on the user's next invoices. Invoices that exist already are never changed. */
export const PUT = handler(async (req: Request) => {
  const user = await apiUser();
  const billing = await parseBody(req, billingSchema);
  await prisma.userProfile.upsert({ where: { userId: user.id }, update: { billing }, create: { userId: user.id, billing } });
  return ok({ billing });
});
