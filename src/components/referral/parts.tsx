import { Mandala } from "@/components/marketing/Mandala";
/** cn() of lib/client only works in the browser part. */
export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Shared look of the invite and partner pages. Works on the server and in the browser. */
export function DarkCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("relative overflow-hidden rounded-[2rem] bg-[linear-gradient(150deg,#160C3D_0%,#24135F_45%,#3B2290_100%)] p-5 text-white sm:p-8", className)}>
      <div className="absolute inset-0 opacity-[0.2] [background-image:radial-gradient(#FFD447_0.9px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black_10%,transparent_70%)]" aria-hidden />
      <div className="absolute -right-16 -top-16 size-64 rounded-full bg-coral/30 blur-[80px]" aria-hidden />
      <Mandala className="absolute -right-14 -top-14 size-56 text-sun/[0.14] motion-safe:animate-[spin_90s_linear_infinite]" />
      <div className="relative">{children}</div>
    </section>
  );
}

export function Tile({ label, value, note, icon: Icon, tone = "bg-brand-soft text-brand-deep", strong }: { label: string; value: string; note?: string; icon?: React.ComponentType<{ className?: string }>; tone?: string; strong?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-3xl border p-4 sm:p-5", strong ? "border-brand/40 bg-brand-soft" : "border-line bg-white")}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold leading-snug text-muted">{label}</p>
        {Icon && <span className={cn("hidden size-8 shrink-0 place-items-center rounded-xl sm:grid", tone)}><Icon className="size-4" /></span>}
      </div>
      <p className="mt-1 break-words font-display text-xl font-extrabold tabular-nums sm:text-2xl">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  );
}

export function Bar({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  const p = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className={cn("h-2 overflow-hidden rounded-full bg-ink/10", className)}>
      <div className="h-full rounded-full bg-brand transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${p}%` }} />
    </div>
  );
}

const TONES: Record<string, string> = {
  good: "bg-mint-soft text-[#0F6B4F]",
  wait: "bg-sun-soft text-[#7A5B00]",
  bad: "bg-coral-soft text-[#C2392F]",
  plain: "bg-ink/5 text-muted",
};
export const toneOf = (status: string) => TONES[({ APPROVED: "good", PAID: "good", SUCCESSFUL: "good", PENDING: "wait", UNDER_REVIEW: "wait", HELD: "wait", REVERSED: "bad", REJECTED: "bad" } as Record<string, string>)[status] ?? "plain"];
export function Pill({ status, children }: { status: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", toneOf(status))}>{children}</span>;
}

export const H2 = ({ children, sub, id }: { children: React.ReactNode; sub?: string; id?: string }) => (
  <div className="mb-3"><h2 id={id} className="font-display text-xl font-bold">{children}</h2>{sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}</div>
);
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-3xl border border-dashed border-line bg-white px-5 py-10 text-center text-sm text-muted">{children}</p>;
