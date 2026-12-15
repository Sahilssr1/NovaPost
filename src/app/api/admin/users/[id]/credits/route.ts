import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { adjustCredits, getWallet } from "@/lib/credits";
import { logActivity } from "@/lib/activity";

type Ctx = { params: Promise<{ id: string }> };

/** A user's wallet and recent credit history (admin view). */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  await apiAdmin();
  const { id } = await params;
  const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw new HttpError(404, "User not found");
  const wallet = await getWallet(id);
  const [history] = await Promise.all([
    prisma.creditTxn.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, delta: true, reason: true, note: true, balance: true, createdAt: true } }),
  ]);
  return ok({ wallet, history });
});

/** Add (positive) or remove (negative) credits, with a reason the user can see. */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const admin = await apiAdmin();
  const { id } = await params;
  const body = await parseBody(req, z.object({ delta: z.number().int().min(-100000).max(100000).refine((n) => n !== 0, "Enter a number other than 0"), note: z.string().trim().min(2).max(120) }));
  const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw new HttpError(404, "User not found");
  const wallet = await adjustCredits(id, body.delta, body.note, admin.id);
  await logActivity(admin.id, "admin.credits.adjust", "user", id, { delta: wallet.applied, note: body.note });
  return ok({ wallet });
});
