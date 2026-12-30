import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { DesignsGrid } from "@/components/dashboard/DesignsGrid";

export const metadata: Metadata = { title: "My designs" };
export const dynamic = "force-dynamic";

export default async function DesignsPage() {
  const user = await requireUser("/dashboard");
  const [designs, ent, downloads] = await Promise.all([
    prisma.design.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 200,
      select: { id: true, title: true, format: true, width: true, height: true, thumbnailUrl: true, updatedAt: true, brandTemplate: true },
    }),
    getEntitlements(user.id),
    prisma.download.count({ where: { userId: user.id } }),
  ]);
  const max = ent.limits.maxDesigns;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">My designs</h1>
          <p className="mt-1 text-muted">Everything you&apos;ve made, saved automatically.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Stat label="Designs" value={max < 0 ? `${designs.length}` : `${designs.length} / ${max}`} />
          <Stat label="Downloads" value={String(downloads)} />
          <Stat label="Plan" value={ent.planName} />
        </div>
      </div>
      <DesignsGrid initial={designs.map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() }))} />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-4 py-2">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display text-lg font-bold leading-tight">{value}</p>
    </div>
  );
}
