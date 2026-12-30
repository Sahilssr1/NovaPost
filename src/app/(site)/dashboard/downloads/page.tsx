import type { Metadata } from "next";
import Link from "next/link";
import { Download, ImageOff } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatIndia } from "@/lib/india-time";
import { accountText, dateLocale } from "@/lib/i18n-account";
import { getLocale } from "@/lib/locale";
import { PagedRows } from "@/components/ui/Paged";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Downloads" };
export const dynamic = "force-dynamic";

const TONE: Record<string, string> = { PNG: "bg-brand-soft text-brand", JPG: "bg-sun-soft text-[#7A5B00]", PDF: "bg-coral-soft text-[#C2392F]", MP4: "bg-mint-soft text-[#0F6B4F]", WEBM: "bg-mint-soft text-[#0F6B4F]" };

export default async function DownloadsPage() {
  const user = await requireUser("/dashboard/downloads");
  const locale = await getLocale();
  const t = accountText(locale);
  const type = (format: string) => (format === "WEBM" ? t("tile.video") : format);
  const items = await prisma.download.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { design: { select: { id: true, title: true, thumbnailUrl: true, updatedAt: true, deletedAt: true } } },
  });
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("dl.title")}</h1>
      <p className="mb-6 mt-1 text-muted">{t("dl.sub")}</p>
      {items.length === 0 ? (
        <EmptyState icon={<Download />} title={t("dl.empty")} body={t("dl.emptySub")}>
          <ButtonLink href="/dashboard">{t("dl.mine")}</ButtonLink>
        </EmptyState>
      ) : (
        <PagedRows label={t("dl.title")} locale={locale} rows={items.map((d) => ({
          key: d.id,
          text: `${d.design?.title ?? t("dl.deleted")} ${type(d.format)} ${formatIndia(d.createdAt, { day: "numeric", month: "short", year: "numeric" }, dateLocale(locale))}`,
          node: (
            <li key={d.id} className="flex items-center gap-3 p-3 sm:gap-4 sm:px-5">
              <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#EEEAF8]">
                {!d.design && <ImageOff className="size-5 text-muted" aria-hidden />}
                {d.design && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img decoding="async" src={d.design.thumbnailUrl ?? `/api/designs/${d.design.id}/preview?v=${d.design.updatedAt.getTime()}`} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{d.design?.title ?? t("dl.deleted")}{d.design?.deletedAt && <span className="font-normal text-muted"> {t("dl.trash")}</span>}</p>
                <p className="text-xs text-muted">
                  {/* on phones the file type is written here, so there is room for the Open button */}
                  <span className="font-semibold text-ink/70 sm:hidden">{type(d.format)}{d.scale > 1 && ` ${d.scale}×`} · </span>
                  {formatIndia(d.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }, dateLocale(locale))}<span className="max-sm:hidden"> · {d.scale}×</span>
                </p>
              </div>
              <span className={`w-14 shrink-0 rounded-full py-1 text-center text-xs font-bold max-sm:hidden ${TONE[d.format] ?? "bg-paper"}`}>{type(d.format)}</span>
              {/* same width on every row, so the file types line up when a design is gone */}
              <span className="flex shrink-0 justify-end sm:w-20">
                {d.design && !d.design.deletedAt && (
                  <Link href={`/editor/${d.design.id}`} className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold hover:border-ink sm:py-1.5">{t("dl.open")}</Link>
                )}
              </span>
            </li>
          ),
        }))} />
      )}
    </>
  );
}
