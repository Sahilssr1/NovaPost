import { AdminIcon as DynamicIcon } from "@/components/admin/AdminIcon";
import { formatIndia } from "@/lib/india-time";

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted sm:text-[15px]">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-white p-5 shadow-card ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-display text-base font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note, icon, tint = "bg-brand-soft text-brand" }: { label: string; value: string; note?: string; icon: string; tint?: string }) {
  return (
    <div className="flex items-start gap-3.5 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tint}`}>
        <DynamicIcon name={icon} className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-muted">{label}</p>
        <p className="mt-0.5 font-display text-2xl font-bold tabular-nums">{value}</p>
        {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      </div>
    </div>
  );
}

/** Single-series daily bars (one hue, no legend), with a hover value per bar. */
export function DayBars({ data, label }: { data: { day: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const fmt = (day: string) => new Date(day + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <figure>
      <figcaption className="mb-3 flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-muted">{label}</span>
        <span className="font-display text-xl font-bold tabular-nums">{total}</span>
      </figcaption>
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" aria-hidden />
        <span className="pointer-events-none absolute -top-2.5 right-0 bg-white pl-1 text-[11px] tabular-nums text-muted" aria-hidden>
          {max}
        </span>
        <ul className="flex h-32 items-end gap-[2px] border-b border-line" role="list" aria-label={`${label}, last 14 days`}>
          {data.map((d) => (
            <li key={d.day} className="group relative flex h-full flex-1 items-end justify-center" aria-label={`${fmt(d.day)}: ${d.value}`}>
              <span className="block w-full max-w-[22px] rounded-t-[4px] bg-brand transition group-hover:bg-brand-deep" style={{ height: d.value ? `${Math.max(4, (d.value / max) * 100)}%` : "0%" }} />
              <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-night px-2 py-1 text-xs font-semibold text-white shadow-lg group-hover:block">
                {fmt(d.day)} · {d.value}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted" aria-hidden>
        <span>{fmt(data[0]?.day ?? "")}</span>
        <span>{fmt(data[data.length - 1]?.day ?? "")}</span>
      </div>
    </figure>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    PUBLISHED: "bg-mint-soft text-[#0F6B4F]",
    ACTIVE: "bg-mint-soft text-[#0F6B4F]",
    PAID: "bg-mint-soft text-[#0F6B4F]",
    DRAFT: "bg-sun-soft text-[#7A5B00]",
    CREATED: "bg-sun-soft text-[#7A5B00]",
    ARCHIVED: "bg-ink/5 text-muted",
    EXPIRED: "bg-ink/5 text-muted",
    CANCELLED: "bg-coral-soft text-[#C2392F]",
    SUSPENDED: "bg-coral-soft text-[#C2392F]",
    FAILED: "bg-coral-soft text-[#C2392F]",
    REFUNDED: "bg-ink/5 text-muted",
    APPROVED: "bg-mint-soft text-[#0F6B4F]",
    PENDING: "bg-sun-soft text-[#7A5B00]",
    PENDING_REVIEW: "bg-sun-soft text-[#7A5B00]",
    REJECTED: "bg-coral-soft text-[#C2392F]",
  };
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${map[status] ?? "bg-ink/5 text-muted"}`}>{status.toLowerCase().replace("_", " ")}</span>;
}

export const dateIN = (d: string | Date | null | undefined) => (d ? formatIndia(d, { day: "numeric", month: "short", year: "numeric" }) : "—");
export const dateTimeIN = (d: string | Date | null | undefined) =>
  d ? formatIndia(d, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—";
