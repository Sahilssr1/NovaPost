import { prisma } from "@/lib/db";
import { apiUser, handler, ok } from "@/lib/http";
import { getCreditConfig, getWallet } from "@/lib/credits";

/** The signed-in user's wallet, price list and recent history. */
export const GET = handler(async () => {
  const user = await apiUser();
  const wallet = await getWallet(user.id); // first: it may add this month's entry to the history
  const [prices, history] = await Promise.all([
    getCreditConfig(),
    prisma.creditTxn.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, delta: true, reason: true, note: true, balance: true, createdAt: true } }),
  ]);
  return ok({ wallet, prices, history });
});
