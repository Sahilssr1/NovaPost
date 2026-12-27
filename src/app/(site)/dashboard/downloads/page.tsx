import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatIndia } from "@/lib/india-time";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Downloads" };
export const dynamic = "force-dynamic";

const TONE: Record<string, string> = { PNG: "bg-brand-soft text-brand", JPG: "bg-sun-soft text-[#7A5B00]", PDF: "bg-coral-soft text-[#C2392F]", MP4: "bg-mint-soft text-[#0F6B4F]", WEBM: "bg-mint-soft text-[#0F6B4F]" };

export default async function DownloadsPage() {
  const user = await requireUser("/dashboard/downloads");
  const items = await prisma.download.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { design: { select: { id: true, title: true, thumbnailUrl: true, updatedAt: true, deletedAt: true } } },
  });
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Downloads</h1>
      <p className="mb-6 mt-1 text-muted">A history of everything you&apos;ve exported. Open a design to download it again.</p>
      {items.length === 0 ? (
        <EmptyState icon={<Download />} title="No downloads yet" body="When you download a design as PNG, JPG, PDF or video, it shows up here.">
          <ButtonLink href="/dashboard">Go to my designs</ButtonLink>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white">
          {items.map((d) => (
            <li key={d.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:px-5">
              <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#EEEAF8]">
                {d.design && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img decoding="async" src={d.design.thumbnailUrl ?? `/api/designs/${d.design.id}/preview?v=${d.design.updatedAt.getTime()}`} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{d.design?.title ?? "Deleted design"}{d.design?.deletedAt && <span className="font-normal text-muted"> (in Trash)</span>}</p>
                <p className="text-xs text-muted">
                  {formatIndia(d.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })} · {d.scale}×
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${TONE[d.format] ?? "bg-paper"}`}>{d.format === "WEBM" ? "Video" : d.format}</span>
              {d.design && !d.design.deletedAt && (
                <Link href={`/editor/${d.design.id}`} className="hidden shrink-0 rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold hover:border-ink sm:block">Open</Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
