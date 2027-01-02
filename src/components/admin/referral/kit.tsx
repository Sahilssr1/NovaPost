"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Input, Select } from "@/components/ui/Field";
import { Pager, ScrollBox, SearchBox, STICKY_HEAD, useServerList } from "@/components/ui/Paged";
import { STATUS_WORDS } from "@/lib/referral/words";
import type { PROGRAMS } from "@/lib/referral/rules";

/** What comes over the network: dates are texts. */
export type Json<T> = T extends Date ? string : T extends (infer U)[] ? Json<U>[] : T extends object ? { [K in keyof T]: Json<T[K]> } : T;

export const word = (s: string | null | undefined) => (s ? (STATUS_WORDS[s] ?? s) : "—");
export const rs = (paise: number) => `${paise < 0 ? "−" : ""}₹${(Math.abs(paise) / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

const GOOD = ["APPROVED", "PAID", "SUCCESSFUL", "ACTIVE", "CLEARED"], WAIT = ["PENDING", "UNDER_REVIEW", "FLAGGED"], BAD = ["REVERSED", "BLOCKED", "REJECTED", "SUSPENDED"];
export const Status = ({ s, children }: { s: string; children?: React.ReactNode }) => (
  <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold", GOOD.includes(s) ? "bg-mint-soft text-[#0F6B4F]" : WAIT.includes(s) ? "bg-sun-soft text-[#7A5B00]" : BAD.includes(s) ? "bg-coral-soft text-[#C2392F]" : "bg-ink/5 text-muted")}>{children ?? word(s)}</span>
);
export const Who = ({ user, note }: { user: { name: string; email: string } | null | undefined; note?: React.ReactNode }) => (
  <div className="min-w-0"><p className="font-semibold">{user?.name ?? "—"}</p><p className="break-all text-xs text-muted">{user?.email}</p>{note}</div>
);
export const Act = ({ danger, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) => (
  <button type="button" {...p} className={cn("whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold disabled:opacity-50", danger ? "text-[#C2392F] hover:bg-coral-soft" : "text-brand hover:bg-brand-soft")} />
);

/** One admin step: sends it, says how it went, and refreshes the numbers on the tabs. */
export function useStep() {
  const toast = useToast(), router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async <T = unknown,>(body: Record<string, unknown>, done: string, after?: () => void): Promise<T | string> => {
    setBusy(true);
    try {
      const r = await api<T>("/api/admin/referrals", { method: "POST", json: body });
      if (done) toast.success(done);
      after?.();
      router.refresh();
      return r;
    } catch (e) {
      toast.error(e);
      return (e as Error).message;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}

export async function download(body: Record<string, unknown>) {
  const res = await fetch("/api/admin/referrals/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "The file couldn't be made.");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "kalavix-report";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function Downloads({ body }: { body: Record<string, unknown> }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const get = async (format: string) => {
    setBusy(format);
    await download({ ...body, format }).catch((e) => toast.error(e));
    setBusy("");
  };
  return (
    <div className="flex gap-1.5">
      {([["csv", "CSV"], ["xlsx", "Excel"]] as const).map(([f, l]) => <button key={f} type="button" disabled={!!busy} onClick={() => get(f)} className="h-11 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-paper disabled:opacity-50" aria-label={`Download as ${l}`}>{busy === f ? "…" : l}</button>)}
    </div>
  );
}

export type Filter = { key: string; label: string; options: [string, string][] };
export const PROGRAM_FILTER: Filter = { key: "program", label: "All programmes", options: (["REFER", "AFFILIATE", "AMBASSADOR"] satisfies (typeof PROGRAMS)[number][]).map((p) => [p, word(p)]) };
export const PARTNER_FILTER: Filter = { ...PROGRAM_FILTER, options: PROGRAM_FILTER.options.slice(1) };
export const statuses = (...s: string[]): Filter => ({ key: "status", label: "All statuses", options: s.map((x) => [x, word(x)]) });

/** Search, filters, dates, table, pages and download of one list. */
export function ListView<T extends { id: string }>({ view, fixed = {}, start = {}, filters = [], dates, search, heads, right = [], minWidth = 820, empty, row, title, q = "" }: {
  view: string; fixed?: Record<string, string>; start?: Record<string, string>; filters?: Filter[]; dates?: boolean; search: string; heads: string[]; right?: number[]; minWidth?: number; empty: string; title: string; q?: string;
  row: (item: Json<T>, reload: () => void) => React.ReactNode;
}) {
  const [f, setF] = useState<Record<string, string>>(start);
  const all = { view, ...f, ...fixed };
  const s = useServerList<Json<T>>("/api/admin/referrals/list", all);
  const [asked, setAsked] = useState(false);
  if (q && !asked) { setAsked(true); s.setQ(q); }
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); s.first(); };
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
        <h2 className="mr-auto w-full font-display text-base font-bold xl:w-auto">{title}</h2>
        <SearchBox value={s.q} onChange={s.setQ} label={search} className="sm:w-72" />
        {filters.map((x) => (
          <Select key={x.key} aria-label={x.label} value={f[x.key] ?? ""} onChange={(e) => set(x.key, e.target.value)} className="!w-auto">
            <option value="">{x.label}</option>
            {x.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        ))}
        {dates && (["from", "to"] as const).map((k) => <label key={k} className="flex items-center gap-1.5 text-xs text-muted">{k === "from" ? "From" : "To"}<Input type="date" value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} className="!w-auto" /></label>)}
        <Downloads body={{ ...all, q: s.query, what: "list" }} />
      </div>
      <ScrollBox label={title} resetKey={s.resetKey} className="border-t border-line">
        <table className={cn("w-full text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_td:first-child]:pl-5 [&_th]:px-3 [&_th]:py-3 [&_th:first-child]:pl-5", !heads.at(-1) && "[&_td:last-child]:sticky [&_td:last-child]:right-0 [&_td:last-child]:bg-white dark:[&_td:last-child]:bg-[var(--surface)] [&_th:last-child]:sticky [&_th:last-child]:right-0 [&_th:last-child]:bg-paper")} style={{ minWidth }}>
          <thead className={STICKY_HEAD}><tr>{heads.map((h, i) => <th key={i} className={right.includes(i) ? "text-right" : ""}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {!s.items && !s.failed && Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={heads.length}><div className="h-4 w-2/3 animate-pulse rounded bg-ink/5" /></td></tr>)}
            {s.failed && !s.items && <tr><td colSpan={heads.length} className="!py-10 text-center text-muted">The list couldn&apos;t be loaded. <Act onClick={s.load}>Try again</Act></td></tr>}
            {s.items?.length === 0 && <tr><td colSpan={heads.length} className="!py-10 text-center text-muted">{s.query || Object.values(f).some(Boolean) ? "Nothing found. Try another search or filter." : empty}</td></tr>}
            {s.items?.map((i) => row(i, s.load))}
          </tbody>
        </table>
      </ScrollBox>
      <Pager {...s.pager} className="border-t border-line p-3 sm:px-5" />
    </section>
  );
}
