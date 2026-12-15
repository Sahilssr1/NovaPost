import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiStaff, handler, ok, parseBody } from "@/lib/http";
import { TIERS } from "@/lib/tiers";
import { logActivity } from "@/lib/activity";

/** Bulk changes from the admin template list (for now: set the tier). */
export const POST = handler(async (req: Request) => {
  const user = await apiStaff();
  const body = await parseBody(req, z.object({ ids: z.array(z.string().max(40)).min(1).max(200), tier: z.enum(TIERS) }));
  const r = await prisma.template.updateMany({ where: { id: { in: body.ids } }, data: { tier: body.tier, isPremium: body.tier !== "ESSENTIALS" } });
  await logActivity(user.id, "template.bulk.tier", "template", undefined, { tier: body.tier, count: r.count });
  return ok({ updated: r.count });
});
