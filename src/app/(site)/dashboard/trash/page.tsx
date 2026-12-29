import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TRASH_DAYS, TRASH_MAX } from "@/lib/designs";
import { TrashGrid } from "@/components/dashboard/TrashGrid";

export const metadata: Metadata = { title: "Trash" };
export const dynamic = "force-dynamic";

export default async function TrashPage() {
  const user = await requireUser("/dashboard/trash");
  const designs = await prisma.design.findMany({
    where: { userId: user.id, deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
    take: TRASH_MAX,
    select: { id: true, title: true, thumbnailUrl: true, updatedAt: true, deletedAt: true },
  });
  const now = Date.now();
  return (
    <>
      <Link href="/dashboard" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> My designs</Link>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Trash</h1>
      <p className="mb-6 mt-1 text-muted">Deleted designs stay here for {TRASH_DAYS} days. After that they are removed for good. The Trash holds your last {TRASH_MAX} designs.</p>
      <TrashGrid
        initial={designs.map((d) => ({
          id: d.id,
          title: d.title,
          thumb: d.thumbnailUrl ?? `/api/designs/${d.id}/preview?v=${d.updatedAt.getTime()}`,
          daysLeft: Math.max(0, Math.ceil(TRASH_DAYS - (now - d.deletedAt!.getTime()) / 86_400_000)),
        }))}
      />
    </>
  );
}
