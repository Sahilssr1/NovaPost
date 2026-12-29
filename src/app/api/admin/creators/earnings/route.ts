import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { emailSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";

/** Unpaid creator earnings that came from one customer's downloads. */
async function unpaidFrom(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new HttpError(404, "No customer has this email address.");
  const downloads = await prisma.download.findMany({ where: { userId: user.id, templateId: { not: null }, credits: { gt: 0 } }, select: { id: true } });
  const ids = downloads.map((d) => d.id);
  const items = [];
  // SQLite takes a limited number of values in one query
  for (let i = 0; i < ids.length; i += 500) {
    items.push(...(await prisma.creatorEarning.findMany({
      where: { downloadId: { in: ids.slice(i, i + 500) }, status: "EARNED" },
      select: { id: true, amountPaise: true, createdAt: true, creator: { select: { displayName: true } }, template: { select: { title: true } } },
    })));
  }
  return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/**
 * For refunds: find the unpaid creator earnings from a customer (by email, sent in the body so it never lands in a URL),
 * then cancel the chosen ones. Earnings that were already paid out are never changed.
 */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const body = await parseBody(
    req,
    z.discriminatedUnion("action", [
      z.object({ action: z.literal("find"), email: emailSchema }),
      z.object({ action: z.literal("cancel"), email: emailSchema, ids: z.array(z.string().max(90)).min(1).max(1000), reason: z.string().trim().min(3, "Write why, e.g. customer refunded").max(200) }),
    ]),
  );
  const items = await unpaidFrom(body.email);
  if (body.action === "find") return ok({ items });
  const ids = items.map((x) => x.id).filter((id) => body.ids.includes(id));
  let cancelled = 0;
  for (let i = 0; i < ids.length; i += 500) {
    // the status in the filter means a payout recorded meanwhile wins
    const r = await prisma.creatorEarning.updateMany({ where: { id: { in: ids.slice(i, i + 500) }, status: "EARNED" }, data: { status: "VOID", voidReason: body.reason } });
    cancelled += r.count;
  }
  if (!cancelled) throw new HttpError(409, "These earnings were already paid or cancelled. Search again.");
  await logActivity(admin.id, "admin.creator.earnings.cancel", "creator", undefined, { count: cancelled, reason: body.reason });
  return ok({ cancelled });
});
