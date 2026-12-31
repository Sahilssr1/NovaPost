"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { api, cn } from "@/lib/client";
import { Select } from "@/components/ui/Field";
import { Panel, Stat } from "@/components/admin/ui";
import { ADMIN_TABS, SeriesChart } from "@/components/referral/SeriesChart";
import { RangePicker, Rates, lastDays } from "@/components/referral/SeriesPanel";
import type { AdminOverview } from "@/lib/referral/stats";
import type { AdminTab } from "./ReferralAdmin";
import { Act, Downloads, PROGRAM_FILTER, rs, word } from "./kit";

const nf = (n: number) => n.toLocaleString("en-IN");
const rate = (a: number, b: number) => (b ? `${Math.min(100, Math.round((a / b) * 100))}%` : "—");

export function Overview({ go }: { go: (t: AdminTab) => void }) {
  const [range, setRange] = useState(() => lastDays(30)), [program, setProgram] = useState("");
  const [d, setD] = useState<AdminOverview | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(true);
  const latest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latest.current;
    setBusy(true);
    try {
      const r = await api<AdminOverview>("/api/admin/referrals/stats", { method: "POST", json: { program, range } });
      if (mine === latest.current) { setD(r); setError(""); }
    } catch (e) {
      if (mine === latest.current) setError((e as Error).message);
    }
    if (mine === latest.current) setBusy(false);
  }, [program, range]);
  useEffect(() => void load(), [load]);

  const todo = d && ([["affiliates", d.todo.affiliates, d.todo.affiliates === 1 ? "affiliate application" : "affiliate applications"], ["ambassadors", d.todo.ambassadors, d.todo.ambassadors === 1 ? "ambassador application" : "ambassador applications"], ["withdrawals", d.todo.withdrawals, d.todo.withdrawals === 1 ? "open withdrawal" : "open withdrawals"], ["review", d.todo.flagged, d.todo.flagged === 1 ? "invite to check" : "invites to check"]] as [AdminTab, number, string][]).filter(([, n]) => n);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <RangePicker value={range} onChange={setRange} />
        <Select aria-label="Programme" value={program} onChange={(e) => setProgram(e.target.value)} className="!w-auto"><option value="">All programmes</option>{PROGRAM_FILTER.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <div className="ml-auto"><Downloads body={{ what: "days", view: "users", program, ...range }} /></div>
      </div>
      {error && <Panel><p role="alert" className="py-6 text-center text-muted">{error} <Act onClick={load}>Try again</Act></p></Panel>}
      {!d && !error && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-ink/5" />)}</div>}
      {d && (
        <div className={cn("space-y-4 transition-opacity", busy && "opacity-60")} aria-busy={busy}>
          {todo!.length > 0 && <div className="flex flex-wrap gap-2 rounded-2xl bg-sun-soft p-3 text-sm text-[#7A5B00]"><b className="px-1 py-1.5">Waiting for you:</b>{todo!.map(([t, n, l]) => <button key={t} type="button" onClick={() => go(t)} className="rounded-full bg-white px-3 py-1.5 font-semibold hover:underline">{n} {l}</button>)}</div>}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Still to pay out" value={rs(d.money.liabilityPaise)} note={`${rs(d.money.pendingPaise)} pending, ${rs(d.money.approvedPaise)} approved`} icon="Wallet" tint="bg-sun-soft text-[#7A5B00]" />
            <Stat label="Paid out so far" value={rs(d.money.paidOutPaise)} note={`${nf(d.money.payouts)} payouts${d.money.tdsPaise ? `, tax held back ${rs(d.money.tdsPaise)}` : ""}`} icon="Banknote" tint="bg-mint-soft text-[#0F6B4F]" />
            <Stat label="Reward credits given" value={nf(d.credits.given)} note={`${nf(d.credits.left)} not used yet`} icon="Coins" />
            <Stat label="Taken back after refunds" value={rs(d.reversals.commissionPaise)} note={`${nf(d.reversals.count)} refunds, ${nf(d.reversals.credits)} credits, in this time`} icon="Undo2" tint="bg-coral-soft text-[#C2392F]" />
          </div>
          <Panel title="Numbers over time"><SeriesChart data={d.series} tabs={program === "REFER" ? ADMIN_TABS.slice(0, 3) : ADMIN_TABS} /><Rates total={d.series.total} /></Panel>

          <Panel title="This month compared with the same days last month">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {([["Link clicks", "clicks"], ["Registrations", "signups"], ["First payments", "paid"], ["Successful", "successful"], ["Revenue", "revenuePaise"]] as const).map(([l, k]) => {
                const a = d.growth.now[k], b = d.growth.last[k], up = a - b;
                return <div key={k}><dt className="text-xs text-muted">{l}</dt><dd className="font-display text-xl font-bold tabular-nums">{k === "revenuePaise" ? rs(a) : nf(a)}</dd><p className={cn("text-xs font-semibold", up > 0 ? "text-[#0F6B4F]" : up < 0 ? "text-[#C2392F]" : "text-muted")}>{b ? `${up > 0 ? "▲ +" : up < 0 ? "▼ −" : ""}${Math.abs(Math.round((up / b) * 100))}%` : up ? "new" : "no change"} <span className="font-normal text-muted">(was {k === "revenuePaise" ? rs(b) : nf(b)})</span></p></div>;
              })}
            </dl>
          </Panel>

          <Panel title="By programme">
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="By programme"><table className="w-full min-w-[640px] text-sm [&_td]:py-2.5 [&_td]:pr-4 [&_th]:py-2 [&_th]:pr-4"><thead className="text-left text-xs text-muted"><tr><th>Programme</th>{["Clicks", "Registrations", "First payments", "Reg. → payment", "Successful", "Revenue", "Commission"].map((h) => <th key={h} className="text-right">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">{d.programmes.map((p) => <tr key={p.program}><td className="font-semibold">{word(p.program)}</td>{[nf(p.clicks), nf(p.signups), nf(p.paid), rate(p.paid, p.signups), nf(p.successful), rs(p.revenuePaise), p.program === "REFER" ? "—" : rs(p.commissionPaise)].map((v, i) => <td key={i} className="text-right tabular-nums">{v}</td>)}</tr>)}</tbody></table></div>
          </Panel>

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="Where the commission goes"><Bars rows={d.distribution.map((x) => ({ name: x.name, value: x.paise }))} /></Panel>
            <Panel title="Top affiliates"><Top rows={d.top.AFFILIATE} /></Panel>
            <Panel title="Top ambassadors"><Top rows={d.top.AMBASSADOR} /></Panel>
          </div>

          <Panel title="Credit check">
            {d.ledger.length === 0 ? <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-5 text-[#0F6B4F]" /> Every credit balance matches its history.</p> : <div className="text-sm"><p className="flex items-center gap-2 font-semibold text-[#C2392F]"><AlertTriangle className="size-5" /> These balances don&apos;t match their history:</p><ul className="mt-2 space-y-1">{d.ledger.map((x) => <li key={x.email} className="[overflow-wrap:anywhere]">{x.email}: balance {nf(x.wallet)}, history {nf(x.history)}</li>)}</ul></div>}
          </Panel>
        </div>
      )}
    </div>
  );
}

const None = () => <p className="py-6 text-center text-sm text-muted">Nothing in this time yet.</p>;

/** One measure, one colour; every bar carries its own value. */
function Bars({ rows }: { rows: { name: string; value: number }[] }) {
  if (!rows.length) return <None />;
  const max = Math.max(...rows.map((r) => Math.abs(r.value))), sum = rows.reduce((n, r) => n + Math.max(0, r.value), 0);
  return <ul className="space-y-3">{rows.map((r) => <li key={r.name}><p className="flex justify-between gap-2 text-sm"><span className="font-semibold">{r.name}</span><span className="tabular-nums">{rs(r.value)}{r.value > 0 && <span className="text-muted"> · {rate(r.value, sum)}</span>}</span></p><div className="mt-1 h-3"><div className="h-full min-w-0.5 rounded-r-[4px]" style={{ width: `${(Math.abs(r.value) / max) * 100}%`, background: r.value < 0 ? "#E5573A" : "#7955E9" }} /></div></li>)}</ul>;
}

function Top({ rows }: { rows: AdminOverview["top"]["AFFILIATE"] }) {
  if (!rows.length) return <None />;
  return <ol className="divide-y divide-line text-sm">{rows.map((r, i) => <li key={r.id} className="flex items-center gap-3 py-2"><span className="w-5 text-right font-bold text-muted">{i + 1}</span><span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="text-xs text-muted">{r.district ? `${r.district} · ` : ""}{nf(r.sales)} sales · commission {rs(r.commissionPaise)}</span></span><span className="font-semibold tabular-nums">{rs(r.revenuePaise)}</span></li>)}</ol>;
}
