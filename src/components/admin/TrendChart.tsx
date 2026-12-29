"use client";
import { useState } from "react";
import { cn } from "@/lib/client";

type Row = { day: string; published: number; created: number; imported: number; signups: number; downloads: number; revenuePaise: number };
type Series = { key: keyof Omit<Row, "day">; label: string; color: string };
type Tab = { id: string; label: string; series: Series[]; money?: boolean };

const BRAND = "#7955E9";
const TEAL = "#14A38B";
const TABS: Tab[] = [
  { id: "templates", label: "Templates", series: [{ key: "published", label: "Published", color: BRAND }, { key: "created", label: "Created", color: TEAL }] },
  { id: "signups", label: "Sign-ups", series: [{ key: "signups", label: "Sign-ups", color: BRAND }] },
  { id: "downloads", label: "Downloads", series: [{ key: "downloads", label: "Downloads", color: BRAND }] },
  { id: "revenue", label: "Revenue", money: true, series: [{ key: "revenuePaise", label: "Revenue", color: BRAND }] },
];

/** Rounds up to 1, 2, 5 × 10ⁿ so the gridlines land on friendly numbers. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const dayLabel = (day: string) => new Date(day + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const inr = (paise: number) => "₹" + Math.round(paise / 100).toLocaleString("en-IN");
const short = (n: number, money?: boolean) => {
  const v = money ? n / 100 : n;
  const s = v >= 100000 ? `${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${v}`;
  return money ? `₹${s}` : s;
};

export function TrendChart({ days, money }: { days: Row[]; money: boolean }) {
  const [tabId, setTabId] = useState("templates");
  const [hover, setHover] = useState<number | null>(null);
  const tab = TABS.find((t) => t.id === tabId)!;
  const values = days.flatMap((d) => tab.series.map((s) => d[s.key])).sort((a, b) => b - a);
  // one huge day (e.g. a bulk import) would flatten every other bar: scale to the rest and cap that bar
  const outlier = values[0] > 4 * Math.max(1, values[1] ?? 0) && values[0] > 20;
  const max = niceMax(outlier ? Math.max(4, Math.ceil((values[1] ?? 0) * 1.25)) : Math.max(0, values[0] ?? 0));
  const ticks = [max, max / 2, 0];
  const fmt = (n: number) => (tab.money ? inr(n) : n.toLocaleString("en-IN"));
  const sum = (s: Series, from: number, to: number) => days.slice(from, to).reduce((a, d) => a + d[s.key], 0);
  const main = tab.series[0];
  const last7 = sum(main, 7, 14), prev7 = sum(main, 0, 7);
  const change = prev7 ? Math.round(((last7 - prev7) / prev7) * 100) : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Chart" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-paper p-1 scrollbar-none">
          {TABS.filter((t) => money || !t.money).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={t.id === tabId}
              onClick={() => setTabId(t.id)}
              className={cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition", t.id === tabId ? "bg-brand text-white shadow-sm" : "text-muted hover:bg-white hover:text-ink")}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          {tab.series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-muted">
              <span className="size-2 rounded-sm" style={{ background: s.color }} />
              {s.label} <b className="font-semibold tabular-nums text-ink">{fmt(sum(s, 0, 14))}</b>
            </span>
          ))}
          <span className="whitespace-nowrap text-muted">
            vs last week{" "}
            {change == null ? (
              <b className="font-semibold text-ink">{fmt(last7)}</b>
            ) : (
              <b className={cn("font-semibold", change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(change)}%
              </b>
            )}
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        {/* y axis */}
        <div className="flex h-60 w-9 shrink-0 flex-col justify-between text-right text-[10px] tabular-nums text-muted" aria-hidden>
          {ticks.map((t) => <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{short(t, tab.money)}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-60" onMouseLeave={() => setHover(null)}>
            {ticks.map((t, i) => (
              <div key={t} className={cn("pointer-events-none absolute inset-x-0 border-t", i === ticks.length - 1 ? "border-line" : "border-dashed border-line/70")} style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} aria-hidden />
            ))}
            <ul className="absolute inset-0 flex items-end" role="list" aria-label={`${tab.label}, last 14 days`}>
              {days.map((d, i) => (
                <li
                  key={d.day}
                  onMouseEnter={() => setHover(i)}
                  className={cn("relative flex h-full flex-1 items-end justify-center gap-[2px] px-[3px]", hover === i && "bg-ink/[0.03]")}
                  aria-label={`${dayLabel(d.day)}: ${tab.series.map((s) => `${s.label} ${fmt(d[s.key])}`).join(", ")}`}
                >
                  {tab.series.map((s) => {
                    const v = d[s.key];
                    const capped = v > max;
                    return (
                      <span
                        key={s.key}
                        className="relative block w-full max-w-[14px] rounded-t-[3px] transition-opacity"
                        style={{ background: s.color, height: v ? `${capped ? 100 : Math.max(3, (v / max) * 100)}%` : "0%", opacity: hover == null || hover === i ? 1 : 0.55 }}
                      >
                        {capped && (
                          <>
                            {/* break mark: this bar is taller than the chart */}
                            <span className="absolute inset-x-0 top-2 h-1 -skew-y-12 bg-white dark:bg-[var(--surface)]" aria-hidden />
                            <span className="absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 whitespace-nowrap rounded bg-night px-1 text-[9px] font-semibold tabular-nums text-white">{short(v, tab.money)}</span>
                          </>
                        )}
                      </span>
                    );
                  })}
                  {hover === i && (
                    <div className={cn("pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-night px-2.5 py-1.5 text-[11px] text-white shadow-lg", i > 10 ? "right-0" : i < 3 ? "left-0" : "left-1/2 -translate-x-1/2")}>
                      <p className="mb-0.5 font-semibold">{dayLabel(d.day)}{i === days.length - 1 ? " · today" : ""}</p>
                      {tab.series.map((s) => (
                        <p key={s.key} className="flex items-center gap-1.5">
                          <span className="size-1.5 rounded-sm" style={{ background: s.color }} />
                          {s.label}: <b className="tabular-nums">{fmt(d[s.key])}</b>
                        </p>
                      ))}
                      {tab.id === "templates" && d.imported > 0 && <p className="text-white/70">of which imported: {d.imported}</p>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
          {/* x axis: every other day, plus today */}
          <div className="mt-1.5 flex text-[10px] text-muted" aria-hidden>
            {days.map((d, i) => (
              <span key={d.day} className={cn("flex-1 text-center", i === days.length - 1 && "font-semibold text-ink")}>
                {i === days.length - 1 ? "Today" : i % 2 === 1 ? "" : dayLabel(d.day)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 14-day totals across every tab */}
      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-5">
        {([
          ["Published", "published"], ["Created", "created"], ["Imported", "imported"], ["Sign-ups", "signups"], ["Downloads", "downloads"],
        ] as const).map(([label, key]) => (
          <div key={key} className="rounded-2xl bg-paper/60 px-3 py-2">
            <p className="text-[10px] font-medium text-muted">{label} · 14 days</p>
            <p className="text-sm font-bold tabular-nums">{days.reduce((a, d) => a + d[key], 0).toLocaleString("en-IN")}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
