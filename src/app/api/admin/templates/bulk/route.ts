import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiStaff, handler, ok, parseBody } from "@/lib/http";
import { TIERS } from "@/lib/tiers";
import { logActivity } from "@/lib/activity";
import { storage } from "@/lib/storage";
import { picturesIn } from "@/lib/design/pictures";
import { creatorTemplateSelect, publishBlock } from "@/lib/creators";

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
  // creators' designs go live through Creator review, which sets the tier and emails the creator
  const held: { id: string; title: string; why: string }[] = [];
  let good = body.ids;
  if (body.status === "PUBLISHED") {
    good = [];
    for (const id of body.ids) {
      const t = await prisma.template.findUnique({ where: { id }, select: { id: true, title: true, design: true, ...creatorTemplateSelect } });
      if (!t) continue;
      const why = publishBlock(t);
      if (why) {
        held.push({ id, title: t.title, why });
        continue;
      }
      const have = await Promise.all(picturesIn(t.design).map((key) => storage.exists(key)));
      if (have.every(Boolean)) good.push(id);
      else broken.push({ id, title: t.title });
    }
    await prisma.template.updateMany({ where: { id: { in: good }, publishedAt: null }, data: { publishedAt: new Date() } });
  } else {
    // a design that waits for a decision keeps its place in Creator review
    const waiting = await prisma.template.findMany({ where: { id: { in: body.ids }, status: { in: ["PENDING_REVIEW", "REJECTED"] } }, select: { id: true, title: true, ...creatorTemplateSelect } });
    held.push(...waiting.map((t) => ({ id: t.id, title: t.title, why: publishBlock(t)! })));
    good = body.ids.filter((id) => !waiting.some((t) => t.id === id));
  }
  const r = await prisma.template.updateMany({ where: { id: { in: good } }, data: { status: body.status } });
  await logActivity(user.id, "template.bulk.status", "template", undefined, { status: body.status, count: r.count, broken: broken.length });
  return ok({ updated: r.count, broken, held });
});
