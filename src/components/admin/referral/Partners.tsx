"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { dateIN } from "@/components/admin/ui";
import { STATES } from "@/lib/billing";
import { indiaMonth } from "@/lib/india-time";
import { percent, type PartnerProgram } from "@/lib/referral/rules";
import type { PartnerRow } from "@/lib/referral/admin";
import { Act, ListView, Status, Who, rs, statuses, useStep, type Json } from "./kit";

type Row = Json<PartnerRow>;

export function PartnersView({ program, q }: { program: PartnerProgram; q: string }) {
  const amb = program === "AMBASSADOR";
  const [open, setOpen] = useState<{ row: Row; reload: () => void } | null>(null);
  return (
    <>
      <ListView<PartnerRow> view="partners" fixed={{ program }} q={q} title={amb ? "Ambassadors and applications" : "Affiliate partners and applications"} search={amb ? "Search name, email, code or district" : "Search name, email or code"} empty="No applications yet. They arrive here and by email." filters={[statuses("PENDING", "APPROVED", "SUSPENDED", "REJECTED")]}
        heads={["Partner", amb ? "District" : "Rate", "Status", "Customers", "Revenue", "Pending", "Available", "Paid", ""]} right={[3, 4, 5, 6, 7]} minWidth={1060}
        row={(r, reload) => (
          <tr key={r.id}>
            <td><Who user={{ name: r.displayName, email: r.user.email }} note={r.code && <p className="font-mono text-[11px] text-muted">{r.code.code}</p>} />{r.sameAs.map((x) => <p key={x} className="mt-1 text-xs font-semibold text-[#C2392F]">{x}</p>)}</td>
            <td>{amb && <p className="font-semibold">{r.district ?? "—"}<span className="block text-xs font-normal text-muted">{r.stateName}</span></p>}<p className="text-xs text-muted">{r.customRateBps !== null ? `own rate ${percent(r.customRateBps)}` : amb ? "normal rate" : "by level"}</p></td>
            <td><Status s={r.status} />{r.milestone && amb && <p className="mt-1 text-xs text-[#0F6B4F]">milestone reached</p>}<p className="mt-1 whitespace-nowrap text-xs text-muted">{dateIN(r.createdAt)}</p></td>
            <td className="text-right tabular-nums">{r.numbers.customers}</td>
            {[r.numbers.revenuePaise, r.balance.pending, r.balance.available, r.balance.withdrawn].map((n, i) => <td key={i} className="whitespace-nowrap text-right tabular-nums">{rs(n)}</td>)}
            <td className="text-right"><Act onClick={() => setOpen({ row: r, reload })}>{r.status === "PENDING" ? "Decide" : "Manage"}</Act></td>
          </tr>
        )} />
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.row.displayName ?? ""} width="max-w-2xl">{open && <Manage row={open.row} close={() => { open.reload(); setOpen(null); }} />}</Modal>
    </>
  );
}

const bps = (text: string) => (text.trim() === "" ? null : Math.round(Number(text.replace(",", ".")) * 100));

function Manage({ row: r, close }: { row: Row; close: () => void }) {
  const { run, busy } = useStep(), ask = useConfirm();
  const amb = r.program === "AMBASSADOR";
  const [rate, setRate] = useState(r.customRateBps === null ? "" : String(r.customRateBps / 100));
  const [state, setState] = useState(r.state ?? ""), [district, setDistrict] = useState(r.district ?? ""), [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [target, setTarget] = useState({ month: indiaMonth(), metric: "SALES" as "SALES" | "REVENUE", target: "", incentive: "" });
  const [money, setMoney] = useState({ amount: "", note: "" });
  const go = async (body: Record<string, unknown>, done: string) => { setError(""); const e = await run(body, done, close); if (typeof e === "string") setError(e); };
  const setup = () => {
    const v = bps(rate);
    if (v !== null && !(v >= 0 && v <= 9000)) { setError("Enter a rate between 0 and 90, or leave it empty."); return null; }
    return { customRateBps: v, ...(amb ? { state: state || null, district } : {}) };
  };
  const decide = (status: string, done: string) => {
    const s = setup();
    if (!s) return;
    if (status !== "APPROVED" && note.trim().length < 3) return setError("Write a short reason. The partner sees it.");
    return go({ do: "partner", id: r.id, status, note, ...s }, done);
  };
  const box = "rounded-2xl border border-line p-4";
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-coral-soft px-4 py-3 text-sm font-semibold text-[#C2392F]">{error}</p>}
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {([["Email", r.user.email], ["Account since", dateIN(r.user.createdAt)], ["Phone", r.phone], ["Link or page", r.promoUrl], ["Payout to", r.payoutHint], ...(amb ? [["Affiliate customers", r.affiliateCustomers === null ? "not an affiliate" : String(r.affiliateCustomers)], ["250 milestone", r.milestone ? "reached" : "not reached"]] : [])] as [string, string | null][]).map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="break-words font-medium">{v || "—"}</dd></div>)}
        <div className="sm:col-span-2"><dt className="text-xs text-muted">How they want to promote Kalavix</dt><dd className="whitespace-pre-wrap">{r.about || "—"}</dd></div>
      </dl>
      {r.sameAs.length > 0 && <p className="rounded-xl bg-coral-soft px-4 py-3 text-sm text-[#C2392F]">Please check: {r.sameAs.join(", ")}.</p>}

      <div className={box}>
        <h3 className="font-bold">{amb ? "District and commission" : "Commission"}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {amb && <Field label="State" htmlFor="pm-state"><Select id="pm-state" value={state} onChange={(e) => setState(e.target.value)}><option value="">Choose…</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select></Field>}
          {amb && <Field label="District" htmlFor="pm-district"><Input id="pm-district" value={district} onChange={(e) => setDistrict(e.target.value)} maxLength={60} /></Field>}
          <Field label="Own rate in %" htmlFor="pm-rate" hint={`Empty = ${amb ? "the normal ambassador rate" : "the rate of their level"}. New sales only.`}><Input id="pm-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
        </div>
        {r.status !== "PENDING" && <Button size="sm" className="mt-3" loading={busy} onClick={() => { const s = setup(); if (s) void go({ do: "partner", id: r.id, note: "", ...s }, "Saved"); }}>Save</Button>}
      </div>

      {amb && r.status !== "PENDING" && r.status !== "REJECTED" && (
        <div className={box}>
          <h3 className="font-bold">Monthly targets</h3>
          <p className="text-xs text-muted">When the target is reached, the incentive is added as pending commission by itself. A target with the same month and type is replaced.</p>
          {r.targets.length > 0 && <ul className="mt-3 divide-y divide-line text-sm">{r.targets.map((t) => { const f = (n: number) => (t.metric === "SALES" ? `${n}` : rs(n)); return <li key={t.id} className="flex items-center gap-3 py-2"><span className="flex-1"><b>{t.month}</b>: {f(t.done)} of {f(t.target)} {t.metric === "SALES" ? "customers" : "revenue"}, incentive {rs(t.incentivePaise)}</span>{t.done >= t.target && <Status s="APPROVED">Reached</Status>}<button type="button" aria-label={`Delete target ${t.month}`} className="rounded-lg p-1.5 text-muted hover:bg-coral-soft hover:text-[#C2392F]" onClick={async () => { if (await ask.confirm({ title: `Delete the target for ${t.month}?`, message: "A pending incentive for it is cancelled too.", confirmLabel: "Delete", danger: true })) await go({ do: "target-delete", id: t.id }, "Target deleted"); }}><Trash2 className="size-4" /></button></li>; })}</ul>}
          <form className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); const n = Number(target.target), i = Number(target.incentive); if (!(n > 0) || !(i >= 0) || target.incentive === "" || (target.metric === "SALES" && !Number.isInteger(n))) return setError("Enter the target and the incentive as numbers."); void go({ do: "target", profileId: r.id, month: target.month, metric: target.metric, target: target.metric === "SALES" ? n : Math.round(n * 100), incentivePaise: Math.round(i * 100) }, "Target saved"); }}>
            <Field label="Month" htmlFor="tg-m"><Input id="tg-m" type="month" required value={target.month} onChange={(e) => setTarget({ ...target, month: e.target.value })} /></Field>
            <Field label="Counts" htmlFor="tg-t"><Select id="tg-t" value={target.metric} onChange={(e) => setTarget({ ...target, metric: e.target.value as "SALES" })}><option value="SALES">Customers</option><option value="REVENUE">Revenue in ₹</option></Select></Field>
            <Field label="Target" htmlFor="tg-n"><Input id="tg-n" inputMode="decimal" value={target.target} onChange={(e) => setTarget({ ...target, target: e.target.value })} /></Field>
            <Field label="Incentive in ₹" htmlFor="tg-i"><Input id="tg-i" inputMode="decimal" value={target.incentive} onChange={(e) => setTarget({ ...target, incentive: e.target.value })} /></Field>
            <Button type="submit" size="sm" variant="outline" loading={busy}>Save target</Button>
          </form>
        </div>
      )}

      {(r.status === "APPROVED" || r.status === "SUSPENDED") && (
        <form className={box} onSubmit={(e) => { e.preventDefault(); const a = Math.round(Number(money.amount) * 100); if (!a) return setError("Enter an amount, for example 100 or -100."); if (money.note.trim().length < 3) return setError("Write a short reason for the correction."); void go({ do: "manual-commission", profileId: r.id, amountPaise: a, note: money.note }, "Correction saved"); }}>
          <h3 className="font-bold">Correct the balance</h3>
          <p className="text-xs text-muted">Available now: {rs(r.balance.available)}. A correction can be withdrawn at once, and the partner sees the reason.</p>
          <div className="mt-3 grid items-end gap-3 sm:grid-cols-[8rem_1fr_auto]">
            <Field label="Amount in ₹" htmlFor="mc-a"><Input id="mc-a" inputMode="decimal" placeholder="100 or -100" value={money.amount} onChange={(e) => setMoney({ ...money, amount: e.target.value })} /></Field>
            <Field label="Reason" htmlFor="mc-n"><Input id="mc-n" value={money.note} onChange={(e) => setMoney({ ...money, note: e.target.value })} maxLength={300} /></Field>
            <Button type="submit" size="sm" variant="outline" loading={busy}>Add</Button>
          </div>
        </form>
      )}

      <div className={box}>
        <Field label={r.status === "APPROVED" ? "Reason for pausing (the partner sees it)" : "Note to the partner"} htmlFor="pm-note"><Textarea id="pm-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
        <div className="mt-3 flex flex-wrap gap-2">
          {r.status !== "APPROVED" && <Button loading={busy} onClick={() => decide("APPROVED", "Partner is active")}>{r.status === "SUSPENDED" ? "Activate again" : "Approve"}</Button>}
          {r.status === "PENDING" && <Button variant="danger" loading={busy} onClick={() => decide("REJECTED", "Application rejected")}>Reject</Button>}
          {r.status === "APPROVED" && <Button variant="danger" loading={busy} onClick={() => decide("SUSPENDED", "Partner is paused")}>Pause partner</Button>}
        </div>
      </div>
    </div>
  );
}
