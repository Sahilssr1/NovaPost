import { prisma } from "@/lib/db";
import { apiStaff, handler, ok } from "@/lib/http";
import { providerStatus } from "@/lib/assets/providers";

export const GET = handler(async (req: Request) => {
  await apiStaff();
  const page = Math.max(1, Number(new URL(req.url).searchParams.get("page")) || 1);
  const [total, items, uploads] = await Promise.all([
    prisma.asset.count(),
    prisma.asset.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * 40, take: 40, include: { license: true, _count: { select: { templates: true } } } }),
    prisma.upload.aggregate({ _sum: { size: true }, _count: true }),
  ]);
  return ok({ total, items, providers: providerStatus(), uploads: { count: uploads._count, bytes: uploads._sum.size ?? 0 } });
});
