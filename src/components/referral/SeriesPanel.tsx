"use client";
import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { api, cn } from "@/lib/client";
import { indiaDay } from "@/lib/india-time";
import { referralMessage, referralText, type ReferralKey } from "@/lib/i18n-referral";
import type { Locale } from "@/lib/i18n";
import type { DateRange, Series } from "@/lib/referral/stats";
import type { Program } from "@/lib/referral/rules";
import { PARTNER_TABS, REFER_TABS, SeriesChart } from "./SeriesChart";

const DAY = 86_400_000;
export const lastDays = (n: number): DateRange => ({ from: indiaDay(Date.now() - (n - 1) * DAY), to: indiaDay() });

/** 7 days · 30 days · 3 months · 12 months · own dates. */
export function RangePicker({ value, onChange, locale = "en" }: { value: DateRange; onChange: (r: DateRange) => void; locale?: Locale }) {
  const t = referralText(locale);
  const [own, setOwn] = useState(false);
  const [draft, setDraft] = useState(value);
  const on = ([7, 30, 90, 365] as const).find((n) => !own && lastDays(n).from === value.from && lastDays(n).to === value.to);
  const chip = (active: boolean) => cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition", active ? "bg-ink text-white" : "text-muted hover:text-ink");
  const input = "h-9 min-w-0 rounded-lg border border-line bg-white px-2 text-sm text-ink";
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2">
      <div className="flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-line bg-white p-0.5 scrollbar-none">
        {([7, 30, 90, 365] as const).map((n) => <button key={n} type="button" aria-pressed={on === n} onClick={() => { setOwn(false); onChange(lastDays(n)); }} className={chip(on === n)}>{t(`r.${n}` as ReferralKey)}</button>)}
        <button type="button" aria-pressed={own || !on} onClick={() => { setDraft(value); setOwn(true); }} className={chip(own || !on)}>{t("r.own")}</button>
      </div>
      {own && (
        <form onSubmit={(e) => { e.preventDefault(); if (draft.from && draft.to && draft.from <= draft.to) onChange(draft); }} className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <label className="flex items-center gap-1.5">{t("r.from")} <input type="date" required value={draft.from} max={draft.to || indiaDay()} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className={input} /></label>
          <label className="flex items-center gap-1.5">{t("r.to")} <input type="date" required value={draft.to} min={draft.from} max={indiaDay()} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className={input} /></label>
          <button className="rounded-full bg-brand px-3 py-1.5 font-semibold text-white">{t("r.show")}</button>
        </form>
      )}
    </div>
  );
}

const rate = (a: number, b: number) => (b ? `${Math.min(100, Math.round((a / b) * 1000) / 10)}%` : "—");

/** The three conversion rates below a chart. */
export function Rates({ total, locale = "en" }: { total: Series["total"]; locale?: Locale }) {
  const t = referralText(locale);
  return (
    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center sm:text-left">
      {([["c.rate1", rate(total.signups, total.clicks)], ["c.rate2", rate(total.paid, total.signups)], ["c.rate3", rate(total.successful, total.signups)]] as const).map(([k, v]) => (
        <div key={k} className="flex flex-col-reverse"><dt className="text-xs text-muted">{t(k)}</dt><dd className="font-display text-lg font-bold tabular-nums">{v}</dd></div>
      ))}
    </dl>
  );
}

/** A member's own chart with a date filter and a file to download. */
export function SeriesPanel({ program, initial, locale }: { program: Program; initial: Series; locale: Locale }) {
  const t = referralText(locale);
  const [range, setRange] = useState(() => lastDays(30));
  const [data, setData] = useState(initial);
  const [state, setState] = useState<"ok" | "busy" | string>("ok");
  const latest = useRef(0);
  const load = async (r: DateRange) => {
    const mine = ++latest.current;
    setRange(r);
    setState("busy");
    try {
      const next = await api<Series>("/api/referral/stats", { method: "POST", json: { program, range: r } });
      if (mine !== latest.current) return;
      setData(next);
      setState("ok");
    } catch (e) {
      if (mine === latest.current) setState(referralMessage((e as Error).message, locale) || t("c.fail"));
    }
  };
  const file = (format: string) => `/api/referral/export?${new URLSearchParams({ program, what: "days", format, ...range })}`;
  return (
    <section className="min-w-0 rounded-3xl border border-line bg-white p-5 sm:p-6" aria-labelledby="numbers">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="numbers" className="font-display text-lg font-bold">{t("chart.title")}</h2>
        <RangePicker value={range} onChange={load} locale={locale} />
      </div>
      {state !== "ok" && state !== "busy" ? (
        <p className="py-10 text-center text-sm text-muted" role="alert">{state} <button type="button" onClick={() => load(range)} className="font-semibold text-brand hover:underline">{t("c.again")}</button></p>
      ) : (
        <div className={cn("transition-opacity", state === "busy" && "opacity-50")} aria-busy={state === "busy"}>
          <SeriesChart data={data} tabs={program === "REFER" ? REFER_TABS : PARTNER_TABS} locale={locale} />
          <Rates total={data.total} locale={locale} />
        </div>
      )}
      <Files label={t("dl.report")} csv={file("csv")} xlsx={file("xlsx")} className="mt-4" />
    </section>
  );
}

export function Files({ label, csv, xlsx, className = "" }: { label: string; csv: string; xlsx: string; className?: string }) {
  const link = "rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:bg-paper";
  return (
    <p className={cn("flex flex-wrap items-center gap-2 text-xs text-muted", className)}>
      <Download className="size-3.5" aria-hidden /> {label}
      <a href={csv} download className={link}>CSV</a>
      <a href={xlsx} download className={link}>Excel</a>
    </p>
  );
}
