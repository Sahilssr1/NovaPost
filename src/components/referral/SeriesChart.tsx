"use client";
import { useEffect, useRef, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { cn } from "@/lib/client";
import { formatIndia } from "@/lib/india-time";
import { referralText, type ReferralKey } from "@/lib/i18n-referral";
import { dateLocale } from "@/lib/i18n-account";
import type { Locale } from "@/lib/i18n";
import type { Point, Series } from "@/lib/referral/stats";

/** Numbers over time: lines for several series, bars for one. Hover, touch or arrow keys show the values; a table holds them all. */
type Field = Exclude<keyof Point, "key">;
type Line = { key: Field; label: ReferralKey; color: string };
type Tab = { id: string; label: ReferralKey; lines: Line[]; money?: boolean };
const VIOLET = "#7955E9", TEAL = "#14A38B", RUST = "#E5573A";

const FUNNEL: Tab = { id: "funnel", label: "c.funnel", lines: [{ key: "clicks", label: "st.clicks", color: VIOLET }, { key: "signups", label: "st.signups", color: TEAL }, { key: "paid", label: "st.paid", color: RUST }] };
const DONE: Tab = { id: "done", label: "c.done", lines: [{ key: "successful", label: "c.done", color: VIOLET }] };
const SALES: Tab = { id: "sales", label: "c.sales", lines: [{ key: "sales", label: "c.sales", color: VIOLET }] };
const REVENUE: Tab = { id: "revenue", label: "c.revenue", money: true, lines: [{ key: "revenuePaise", label: "c.revenue", color: VIOLET }] };
const COMMISSION: Tab = { id: "commission", label: "c.commission", money: true, lines: [{ key: "commissionPaise", label: "c.commission", color: VIOLET }] };
export const REFER_TABS = [FUNNEL, DONE];
export const PARTNER_TABS = [REVENUE, COMMISSION, SALES, FUNNEL];
export const ADMIN_TABS = [FUNNEL, DONE, REVENUE, COMMISSION, SALES];

/** 1, 2, 5 × 10ⁿ, so the grid lines land on friendly numbers. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: paise % 100 ? 2 : 0 })}`;
const short = (n: number, rs?: boolean) => {
  const v = rs ? n / 100 : n;
  const s = v >= 1e7 ? `${+(v / 1e7).toFixed(1)}Cr` : v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(1)}`;
  return rs ? `₹${s}` : s;
};

const H = 220, TOP = 10, BOTTOM = 24, LEFT = 44;

export function SeriesChart({ data, tabs, locale = "en" }: { data: Series; tabs: Tab[]; locale?: Locale }) {
  const t = referralText(locale);
  const [tabId, setTabId] = useState(tabs[0].id);
  const [table, setTable] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!box.current) return;
    const o = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    o.observe(box.current);
    return () => o.disconnect();
  }, [table]);

  const tab = tabs.find((x) => x.id === tabId) ?? tabs[0];
  const pts = data.points, n = pts.length;
  const fmt = (v: number) => (tab.money ? money(v) : v.toLocaleString("en-IN"));
  const date = (key: string, long = false) =>
    data.unit === "day" ? formatIndia(`${key}T06:00:00Z`, { day: "numeric", month: "short", ...(long ? { year: "numeric" } : {}) }, dateLocale(locale)) : formatIndia(`${key}-15T06:00:00Z`, { month: "short", year: long ? "numeric" : "2-digit" }, dateLocale(locale));
  const values = pts.flatMap((p) => tab.lines.map((l) => p[l.key]));
  const max = tab.money ? niceMax(Math.max(400, ...values) / 100) * 100 : niceMax(Math.max(0, ...values));
  const low = Math.min(0, ...values), min = low < 0 ? -niceMax(-low / (tab.money ? 100 : 1)) * (tab.money ? 100 : 1) : 0;
  const bars = tab.lines.length === 1;
  const inner = w - LEFT - 8, slot = inner / Math.max(1, n);
  const x = (i: number) => LEFT + slot * (i + 0.5);
  const y = (v: number) => TOP + ((max - v) / (max - min)) * (H - TOP - BOTTOM);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(inner / 64))));
  const empty = values.every((v) => v === 0);
  const point = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.min(n - 1, Math.max(0, Math.floor((clientX - r.left - LEFT) / slot))));
  };
  const barW = Math.min(24, Math.max(2, slot - 2));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label={t("chart.title")} className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-paper p-1 scrollbar-none">
          {tabs.map((x2) => (
            <button key={x2.id} type="button" role="tab" aria-selected={x2.id === tab.id} onClick={() => { setTabId(x2.id); setAt(null); }} className={cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition", x2.id === tab.id ? "bg-brand text-white shadow-sm" : "text-muted hover:text-ink")}>
              {t(x2.label)}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setTable(!table)} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold text-muted hover:text-ink">
          {table ? <BarChart3 className="size-3.5" /> : <Table2 className="size-3.5" />} {t(table ? "c.chart" : "c.table")}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {tab.lines.map((l) => (
          <span key={l.key} className="flex items-center gap-1.5 text-muted">
            {!bars && <span className="h-0.5 w-3.5 rounded-full" style={{ background: l.color }} aria-hidden />}
            {t(l.label)} <b className="font-bold tabular-nums text-ink">{fmt(data.total[l.key])}</b>
          </span>
        ))}
      </div>

      {table ? (
        <div className="mt-4 max-h-72 overflow-auto rounded-xl border border-line scrollbar-thin" tabIndex={0} role="region" aria-label={t("c.table")}>
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-paper text-xs text-muted">
              <tr><th className="px-3 py-2 font-semibold">{t("c.day")}</th>{tab.lines.map((l) => <th key={l.key} className="px-3 py-2 text-right font-semibold">{t(l.label)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...pts].reverse().map((p) => <tr key={p.key}><td className="whitespace-nowrap px-3 py-1.5">{date(p.key, true)}</td>{tab.lines.map((l) => <td key={l.key} className="px-3 py-1.5 text-right tabular-nums">{fmt(p[l.key])}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          ref={box}
          className="relative mt-4 touch-pan-y rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand"
          tabIndex={0}
          role="img"
          aria-label={`${t(tab.label)}: ${tab.lines.map((l) => `${t(l.label)} ${fmt(data.total[l.key])}`).join(", ")}`}
          onPointerMove={(e) => point(e.clientX)}
          onPointerDown={(e) => point(e.clientX)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            setAt((v) => Math.min(n - 1, Math.max(0, (v ?? (step > 0 ? -1 : n)) + step)));
          }}
        >
          <svg width="100%" height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" className="block">
            {(min < 0 ? [max, 0, min] : [max, max / 2, 0]).map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={w - 8} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth={1} />
                <text x={LEFT - 8} y={y(v) + 3.5} textAnchor="end" fontSize={11} fill="var(--color-muted)" className="tabular-nums">{v < 0 ? `−${short(-v, tab.money)}` : short(v, tab.money)}</text>
              </g>
            ))}
            {pts.map((p, i) => ((n - 1 - i) % every === 0 ? <text key={p.key} x={Math.min(w - 20, Math.max(LEFT + 10, x(i)))} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--color-muted)">{date(p.key)}</text> : null))}
            {at !== null && <rect x={x(at) - slot / 2} y={TOP} width={slot} height={H - TOP - BOTTOM} fill="var(--color-ink)" opacity={0.05} />}
            {bars
              ? pts.map((p, i) => {
                  const v = p[tab.lines[0].key];
                  if (!v) return null;
                  const h = Math.max(2, Math.abs(y(v) - y(0))), r = Math.min(4, barW / 2, h), l = x(i) - barW / 2, z = y(0);
                  const d = v > 0 ? `M${l},${z}v${-(h - r)}q0,${-r} ${r},${-r}h${barW - 2 * r}q${r},0 ${r},${r}v${h - r}z` : `M${l},${z}v${h - r}q0,${r} ${r},${r}h${barW - 2 * r}q${r},0 ${r},${-r}v${-(h - r)}z`;
                  return <path key={p.key} d={d} fill={tab.lines[0].color} opacity={at === null || at === i ? 1 : 0.55} />;
                })
              : tab.lines.map((l) => (
                  <g key={l.key}>
                    <polyline points={pts.map((p, i) => `${x(i)},${y(p[l.key])}`).join(" ")} fill="none" stroke={l.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {at !== null && <circle cx={x(at)} cy={y(pts[at][l.key])} r={4.5} fill={l.color} className="stroke-white dark:stroke-[var(--surface)]" strokeWidth={2} />}
                  </g>
                ))}
          </svg>
          {empty && <p className="pointer-events-none absolute inset-x-0 top-20 text-center text-sm text-muted"><span className="rounded-full bg-white px-3 py-1">{t("c.none")}</span></p>}
          {at !== null && !empty && pts[at] && (
            <div className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-xl bg-night px-3 py-2 text-xs text-white shadow-lg" style={x(at) > w / 2 ? { right: w - x(at) + slot / 2 + 6 } : { left: x(at) + slot / 2 + 6 }}>
              <p className="mb-1 font-semibold text-white/70">{date(pts[at].key, true)}</p>
              {tab.lines.map((l) => <p key={l.key} className="flex items-center gap-1.5"><span className="h-0.5 w-2.5 rounded-full" style={{ background: l.color }} /><b className="tabular-nums">{fmt(pts[at][l.key])}</b> <span className="text-white/70">{t(l.label)}</span></p>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
