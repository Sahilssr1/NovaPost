import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiStaff, handler, ok, parseBody } from "@/lib/http";
import { TIERS } from "@/lib/tiers";
import { logActivity } from "@/lib/activity";
import { storage } from "@/lib/storage";

/** Our own uploaded pictures inside a design. */
const picturesIn = (design: unknown) => [...new Set([...JSON.stringify(design).matchAll(/"\/uploads\/([^"?]+)/g)].map((m) => m[1]))];

/** Bulk changes from the admin template list: set the tier, or make live / back to draft. */
export const POST = handler(async (req: Request) => {
  const user = await apiStaff();
  const ids = z.array(z.string().max(40)).min(1).max(200);
  const body = await parseBody(req, z.union([z.object({ ids, tier: z.enum(TIERS) }), z.object({ ids, status: z.enum(["PUBLISHED", "DRAFT"]) })]));
  if ("tier" in body) {
    const r = await prisma.template.updateMany({ where: { id: { in: body.ids } }, data: { tier: body.tier, isPremium: body.tier !== "ESSENTIALS" } });
    await logActivity(user.id, "template.bulk.tier", "template", undefined, { tier: body.tier, count: r.count });
    return ok({ updated: r.count });
  }

  // never publish a design whose pictures are missing: customers would get an empty poster
  const broken: { id: string; title: string }[] = [];
  let good = body.ids;
  if (body.status === "PUBLISHED") {
    good = [];
    for (const id of body.ids) {
      const t = await prisma.template.findUnique({ where: { id }, select: { id: true, title: true, design: true } });
      if (!t) continue;
      const have = await Promise.all(picturesIn(t.design).map((key) => storage.exists(key)));
      if (have.every(Boolean)) good.push(id);
      else broken.push({ id, title: t.title });
    }
    await prisma.template.updateMany({ where: { id: { in: good }, publishedAt: null }, data: { publishedAt: new Date() } });
  }
  const r = await prisma.template.updateMany({ where: { id: { in: good } }, data: { status: body.status } });
  await logActivity(user.id, "template.bulk.status", "template", undefined, { status: body.status, count: r.count, broken: broken.length });
  return ok({ updated: r.count, broken });
});
