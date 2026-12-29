import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { maskPan, rupees } from "@/lib/creator-rules";
import { creatorBalances, getCreatorConfig, mailCreator } from "@/lib/creators";

/** Who can be paid now (available balance at or above the minimum) and the latest payouts. */
export const GET = handler(async () => {
  await apiAdmin();
  const cfg = await getCreatorConfig();
  const creators = await prisma.creatorProfile.findMany({ where: { status: { in: ["APPROVED", "SUSPENDED"] } }, include: { user: { select: { email: true } } } });
  const bal = await creatorBalances(creators.map((c) => c.id));
  const due = creators
    .map((c) => ({ id: c.id, displayName: c.displayName, email: c.user.email, upiId: c.upiId, pan: c.pan, status: c.status, ...bal[c.id] }))
    .filter((c) => c.availablePaise > 0 || c.heldPaise > 0)
    .sort((a, b) => b.availablePaise - a.availablePaise);
  const history = await prisma.creatorPayout.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { creator: { select: { displayName: true } } } });
  return ok({ due, history, minPayoutPaise: cfg.minPayoutPaise });
});

/**
 * Records that the admin has sent a creator their available balance by UPI.
 * Marks exactly the earnings that were available at that moment as paid.
 */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const body = await parseBody(req, z.object({ creatorId: z.string().max(64), reference: z.string().trim().min(6, "Enter the UPI reference (UTR) from your bank app").max(40), expectedPaise: z.number().int().positive(), tdsPaise: z.number().int().min(0).default(0), upiId: z.string().max(120) }));
  if (body.tdsPaise >= body.expectedPaise) throw new HttpError(400, "The tax must be less than the payout.");
  const cfg = await getCreatorConfig();
  const c = await prisma.creatorProfile.findUnique({ where: { id: body.creatorId }, include: { user: { select: { email: true } } } });
  if (!c) throw new HttpError(404, "Creator not found");
  // the creator may have changed it after the admin opened the page
  if (c.upiId !== body.upiId) throw new HttpError(409, `This creator's UPI ID is now ${c.upiId}. Refresh the page and check where you sent the money.`);

  const payout = await prisma.$transaction(async (tx) => {
    const rows = await tx.creatorEarning.findMany({ where: { creatorId: c.id, status: "EARNED", availableAt: { lte: new Date() } }, select: { id: true, amountPaise: true } });
    const total = rows.reduce((s, r) => s + r.amountPaise, 0);
    if (total !== body.expectedPaise) throw new HttpError(409, `The balance changed to ${rupees(total)}. Refresh and check before paying.`);
    if (total < cfg.minPayoutPaise) throw new HttpError(400, `The minimum payout is ${rupees(cfg.minPayoutPaise)}.`);
    const p = await tx.creatorPayout.create({ data: { creatorId: c.id, amountPaise: total, tdsPaise: body.tdsPaise, upiId: c.upiId, reference: body.reference, paidById: admin.id } });
    const r = await tx.creatorEarning.updateMany({ where: { id: { in: rows.map((x) => x.id) }, status: "EARNED" }, data: { status: "PAID", payoutId: p.id } });
    if (r.count !== rows.length) throw new HttpError(409, "Another payout was just recorded for this creator. Refresh the page.");
    return p;
  });
  await logActivity(admin.id, "admin.creator.payout", "creator", c.id, { amountPaise: payout.amountPaise, tdsPaise: payout.tdsPaise, reference: payout.reference, pan: maskPan(c.pan) });
  const sent = payout.amountPaise - payout.tdsPaise;
  await mailCreator(c.user.email, `Kalavix payout: ${rupees(sent)}`, `We've sent you ${rupees(sent)}`, [
    payout.tdsPaise ? `Earnings: ${rupees(payout.amountPaise)}. Tax held back (TDS): ${rupees(payout.tdsPaise)}. Sent: ${rupees(sent)}` : `Amount: ${rupees(sent)}`,
    `Sent to UPI ID: ${payout.upiId}`,
    `Reference: ${payout.reference}`,
    "It usually shows in your bank within a few minutes. If it doesn't arrive within 2 days, reply to this email.",
  ]);
  return ok({ payout });
});
