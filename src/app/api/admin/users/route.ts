import { prisma } from "@/lib/db";
import { apiAdmin, handler, ok } from "@/lib/http";

export const GET = handler(async (req: Request) => {
  await apiAdmin();
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim().slice(0, 80);
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const where = q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : {};
  const [total, items] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 25, take: 25,
      select: { id: true, email: true, name: true, role: true, status: true, createdAt: true, lastLoginAt: true, credits: true, planCredits: true, creditsInitialised: true, _count: { select: { designs: true, downloads: true } },
        subscriptions: { where: { status: "ACTIVE", currentPeriodEnd: { gt: new Date() } }, select: { id: true, currentPeriodEnd: true, plan: { select: { name: true, code: true } } }, take: 1 } },
    }),
  ]);
  return ok({ total, page, pages: Math.max(1, Math.ceil(total / 25)), items });
});
