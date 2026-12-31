"use client";
import { useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { dateIN, dateTimeIN } from "@/components/admin/ui";
import type { Payout } from "@/lib/referral/rules";
import type { WithdrawalRow } from "@/lib/referral/admin";
import { Act, ListView, PARTNER_FILTER, Status, Who, rs, useStep, word, type Json } from "./kit";

type Row = Json<WithdrawalRow>;
type Step = { at: string; status: string; by: string; note: string | null };

export function WithdrawalsView() {
  const [open, setOpen] = useState<{ row: Row; reload: () => void } | null>(null);
  return (
    <>
      <p className="mb-4 rounded-2xl bg-brand-soft p-4 text-sm">You send the money yourself from your bank or UPI app, then enter its reference number here. The site never moves money. Ask your accountant how much tax (TDS) to hold back on commission.</p>
      <ListView<WithdrawalRow> view="withdrawals" title="Withdrawals" search="Search partner, email or reference" empty="No withdrawals yet." dates start={{ status: "OPEN" }}
        filters={[PARTNER_FILTER, { key: "status", label: "All statuses", options: [["OPEN", "Open"], ...["PENDING", "UNDER_REVIEW", "APPROVED", "PAID", "REJECTED"].map((s) => [s, word(s)] as [string, string])] }]}
        heads={["Asked", "Partner", "Amount", "Pay to", "Status", "Reference", ""]} right={[2]} minWidth={940}
        row={(w, reload) => (
          <tr key={w.id}>
            <td className="whitespace-nowrap text-muted">{dateIN(w.createdAt)}</td>
            <td><Who user={{ name: w.profile.displayName, email: w.profile.user.email }} note={<p className="text-xs text-muted">{word(w.profile.program)}</p>} />{w.profile.status !== "APPROVED" && <Status s={w.profile.status} />}</td>
            <td className="text-right font-semibold tabular-nums">{rs(w.amountPaise)}{w.tdsPaise > 0 && <p className="text-xs font-normal text-muted">tax {rs(w.tdsPaise)}</p>}</td>
            <td>{w.payoutHint}</td>
            <td><Status s={w.status} />{w.remarks && <p className="mt-1 max-w-52 text-xs text-muted">{w.remarks}</p>}</td>
            <td className="font-mono text-xs text-muted">{w.reference ?? "—"}{w.paidAt && <p>{dateIN(w.paidAt)}</p>}</td>
            <td className="text-right"><Act onClick={() => setOpen({ row: w, reload })}>{["PAID", "REJECTED"].includes(w.status) ? "History" : "Open"}</Act></td>
          </tr>
        )} />
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `${rs(open.row.amountPaise)} for ${open.row.profile.displayName}` : ""} width="max-w-xl">{open && <Process row={open.row} close={() => { open.reload(); setOpen(null); }} />}</Modal>
    </>
  );
}

function Process({ row: w, close }: { row: Row; close: () => void }) {
  const { run, busy } = useStep();
  const [remarks, setRemarks] = useState(""), [reference, setReference] = useState(""), [tds, setTds] = useState("");
  const [pay, setPay] = useState<Payout | null>(null), [error, setError] = useState("");
  const tax = Math.round((Number(tds) || 0) * 100);
  const go = async (to: string, done: string) => {
    setError("");
    if (to === "REJECTED" && remarks.trim().length < 3) return setError("Write why it is rejected. The partner sees this.");
    if (to === "PAID" && !reference.trim()) return setError("Enter the UPI or bank reference number (UTR).");
    if (to === "PAID" && (tds.trim() !== "" && !(Number(tds) >= 0))) return setError("Enter the tax as a number, or leave it empty.");
    const r = await run({ do: "withdrawal", id: w.id, to, remarks, expectedPaise: w.amountPaise, ...(to === "PAID" ? { reference, tdsPaise: tax } : {}) }, done, close);
    if (typeof r === "string") setError(r);
  };
  const show = async () => {
    const r = await run<{ payout: Payout }>({ do: "payout-details", id: w.id }, "");
    if (typeof r === "string") setError(r);
    else setPay(r.payout);
  };
  const open = !["PAID", "REJECTED"].includes(w.status);
  return (
    <div className="space-y-4 text-sm">
      {error && <p role="alert" className="rounded-xl bg-coral-soft px-4 py-3 font-semibold text-[#C2392F]">{error}</p>}
      <p className="flex flex-wrap items-center gap-2"><Status s={w.status} /> {word(w.profile.program)} · {w.rows} transaction{w.rows === 1 ? "" : "s"} · {w.profile.user.email}</p>
      {open && (
        <div className="rounded-2xl border border-line p-4">
          <div className="flex items-center justify-between gap-3"><div><p className="text-xs text-muted">Pay to</p><p className="font-semibold">{w.payoutHint}</p></div>{!pay && <Button size="sm" variant="outline" loading={busy} onClick={show}><Eye className="size-4" /> Show full details</Button>}</div>
          {w.changedDetails && <p className="mt-2 text-xs text-[#C2392F]">The partner changed the payout details after asking. This request still uses the old ones.</p>}
          {pay && <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3">{([["Name", pay.name], ...(pay.method === "UPI" ? [["UPI ID", pay.upiId]] : [["Account number", pay.account], ["IFSC", pay.ifsc]]), ["PAN", pay.pan]] as [string, string][]).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="select-all break-all font-mono font-semibold">{v}</dd></div>)}</dl>}
        </div>
      )}
      {open && <Field label="Remarks (the partner sees them)" htmlFor="wd-r"><Textarea id="wd-r" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={300} /></Field>}
      {w.status === "APPROVED" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Reference number (UTR)" htmlFor="wd-u"><Input id="wd-u" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} className="uppercase" /></Field>
          <Field label="Tax held back (TDS) in ₹" htmlFor="wd-t" hint={`You send ${rs(w.amountPaise - tax)}`}><Input id="wd-t" inputMode="decimal" value={tds} onChange={(e) => setTds(e.target.value)} placeholder="0" /></Field>
        </div>
      )}
      {open && (
        <div className="flex flex-wrap gap-2">
          {w.status === "PENDING" && <Button variant="outline" loading={busy} onClick={() => go("UNDER_REVIEW", "Marked as under review")}>Start checking</Button>}
          {w.status !== "APPROVED" && <Button loading={busy} onClick={() => go("APPROVED", "Withdrawal approved")}>Approve</Button>}
          {w.status === "APPROVED" && <Button loading={busy} onClick={() => go("PAID", "Marked as paid")}>I have paid it</Button>}
          <Button variant="danger" loading={busy} onClick={() => go("REJECTED", "Withdrawal rejected")}>Reject</Button>
        </div>
      )}
      <div><h3 className="font-bold">History</h3><ol className="mt-2 space-y-1.5">{(w.history as unknown as Step[]).map((h, i) => <li key={i} className="flex gap-3"><span className="w-32 shrink-0 text-xs text-muted">{dateTimeIN(h.at)}</span><span><b>{word(h.status)}</b> by {h.by}{h.note && <span className="block text-xs text-muted">{h.note}</span>}</span></li>)}</ol></div>
    </div>
  );
}
