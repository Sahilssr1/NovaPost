import { prisma } from "@/lib/db";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { listPage, listQuery } from "@/lib/admin-list";

/** One page of users, newest first, searched by name or email. */
export const POST = handler(async (req: Request) => {
  await apiAdmin();
  const b = await parseBody(req, listQuery);
  const where = b.q ? { OR: [{ email: { contains: b.q } }, { name: { contains: b.q } }] } : {};
  return ok(await listPage(b, () => prisma.user.count({ where }), (range) => prisma.user.findMany({
    where, ...range, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, email: true, name: true, role: true, status: true, createdAt: true, lastLoginAt: true, credits: true, planCredits: true, creditsInitialised: true, _count: { select: { designs: true, downloads: true } },
      subscriptions: { where: { status: "ACTIVE", currentPeriodEnd: { gt: new Date() } }, select: { id: true, currentPeriodEnd: true, plan: { select: { name: true, code: true } } }, take: 1 } },
  })));
});
