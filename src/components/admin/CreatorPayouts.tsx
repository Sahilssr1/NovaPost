"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Pager, ScrollBox, SearchBox, STICKY_HEAD, usePaged } from "@/components/ui/Paged";
import { Panel, StatusPill, dateTimeIN } from "@/components/admin/ui";
import { rupees } from "@/lib/creator-rules";

type Due = { id: string; displayName: string; email: string; upiId: string; pan: string; status: string; heldPaise: number; availablePaise: number; paidPaise: number; downloads: number };
type Hist = { id: string; amountPaise: number; tdsPaise: number; upiId: string; reference: string; createdAt: string; creator: { displayName: string } };

export function CreatorPayouts() {
  const toast = useToast();
  const [data, setData] = useState<{ due: Due[]; history: Hist[]; minPayoutPaise: number } | null>(null);
  const load = useCallback(async () => {
    try {
      setData(await api("/api/admin/creators/payouts"));
    } catch (e) {
      toast.error(e);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [load]);
  const min = data?.minPayoutPaise ?? 0;
  const dueText = (d: Due) => `${d.displayName} ${d.email} ${d.upiId} ${d.pan}`;
  const payNow = usePaged(data?.due.filter((d) => d.availablePaise >= min) ?? [], dueText, 10);
  const waiting = usePaged(data?.due.filter((d) => d.availablePaise < min) ?? [], dueText);
  const past = usePaged(data?.history ?? [], (h) => `${h.creator.displayName} ${h.upiId} ${h.reference}`);
  if (!data) return <div className="skeleton h-64 rounded-2xl" />;

  const ready = data.due.filter((d) => d.availablePaise >= data.minPayoutPaise);
  const later = data.due.filter((d) => d.availablePaise < data.minPayoutPaise);
  const total = ready.reduce((s, d) => s + d.availablePaise, 0);

  return (
    <div className="space-y-6">
      <Panel title={ready.length ? `Ready to pay: ${rupees(total)} to ${ready.length} creator${ready.length === 1 ? "" : "s"}` : "Nobody to pay right now"}>
        {ready.length === 0 ? (
          <p className="text-sm text-muted">A creator shows here once their earnings have passed the hold period and add up to at least {rupees(data.minPayoutPaise)}.</p>
        ) : (
          <>
            <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>If you must hold back tax (TDS), write it first. Ask your CA when it applies and how much.</li>
              <li>Send the exact amount shown to the creator's UPI ID from your bank or UPI app.</li>
              <li>Copy the UPI reference number (UTR) from the payment receipt.</li>
              <li>Paste it below and click “Record payout”. The creator gets an email.</li>
            </ol>
            {ready.length > 5 && <SearchBox value={payNow.q} onChange={payNow.setQ} label="Search creator, email or UPI ID" className="mb-2" />}
            <ScrollBox label="Creators to pay" resetKey={payNow.resetKey}>
              <ul className="divide-y divide-line">{payNow.shown.map((d) => <PayRow key={d.id} d={d} onDone={load} />)}</ul>
              {payNow.total === 0 && <NothingFound />}
            </ScrollBox>
            {ready.length > 10 && <Pager {...payNow.pager} className="mt-3" />}
          </>
        )}
      </Panel>

      {later.length > 0 && (
        <Panel title="Still building up">
          {later.length > 5 && <SearchBox value={waiting.q} onChange={waiting.setQ} label="Search creator, email or UPI ID" className="mb-2" />}
          <ScrollBox label="Still building up" resetKey={waiting.resetKey}>
          <ul className="divide-y divide-line text-sm">
            {waiting.shown.map((d) => (
              <li key={d.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span className="font-semibold">{d.displayName} <StatusPill status={d.status} /></span>
                <span className="text-muted">Ready {rupees(d.availablePaise)} · on hold {rupees(d.heldPaise)}</span>
              </li>
            ))}
          </ul>
          {waiting.total === 0 && <NothingFound />}
          </ScrollBox>
          {later.length > 10 && <Pager {...waiting.pager} className="mt-3" />}
        </Panel>
      )}

      <Panel title="Payout history">
        {data.history.length === 0 ? (
          <p className="text-sm text-muted">No payouts recorded yet.</p>
        ) : (
          <>
          <SearchBox value={past.q} onChange={past.setQ} label="Search creator, UPI ID or reference" className="mb-3" />
          <ScrollBox label="Payout history" resetKey={past.resetKey} className="rounded-xl border border-line">
            <table className="w-full min-w-[720px] text-sm [&_td]:px-3 [&_th]:px-3">
              <thead className={STICKY_HEAD}><tr><th className="py-2.5 font-semibold">Date</th><th className="font-semibold">Creator</th><th className="font-semibold">UPI ID</th><th className="font-semibold">Reference</th><th className="text-right font-semibold">Tax held</th><th className="text-right font-semibold">Sent</th></tr></thead>
              <tbody className="divide-y divide-line">
                {past.shown.map((h) => (
                  <tr key={h.id}><td className="py-2.5">{dateTimeIN(h.createdAt)}</td><td>{h.creator.displayName}</td><td className="font-mono">{h.upiId}</td><td className="font-mono">{h.reference}</td><td className="text-right tabular-nums">{h.tdsPaise ? rupees(h.tdsPaise) : "—"}</td><td className="text-right font-semibold tabular-nums">{rupees(h.amountPaise - h.tdsPaise)}</td></tr>
                ))}
              </tbody>
            </table>
            {past.total === 0 && <NothingFound />}
          </ScrollBox>
          <Pager {...past.pager} className="mt-3" />
          </>
        )}
      </Panel>

      <CancelEarnings onDone={load} />
    </div>
  );
}

const NothingFound = () => <p className="py-8 text-center text-sm text-muted">Nothing found. Try another word.</p>;

type Unpaid = { id: string; amountPaise: number; createdAt: string; creator: { displayName: string }; template: { title: string } | null };

/** After a refund: take back the unpaid earnings that came from that customer. */
function CancelEarnings({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [found, setFound] = useState<{ email: string; items: Unpaid[] } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("Customer was refunded");
  const [busy, setBusy] = useState(false);
  const send = <T,>(json: object) => api<T>("/api/admin/creators/earnings", { method: "POST", json });

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await send<{ items: Unpaid[] }>({ action: "find", email });
      setFound({ email, items: r.items });
      setPicked(new Set(r.items.map((x) => x.id)));
    } catch (err) {
      setFound(null);
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (!found) return;
    setBusy(true);
    try {
      const r = await send<{ cancelled: number }>({ action: "cancel", email: found.email, ids: [...picked], reason });
      toast.success(`${r.cancelled} earning${r.cancelled === 1 ? "" : "s"} cancelled`);
      setFound(null);
      setEmail("");
      onDone();
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };
  const total = found?.items.filter((x) => picked.has(x.id)).reduce((s, x) => s + x.amountPaise, 0) ?? 0;
  return (
    <Panel title="Refunded a customer?">
      <p className="text-sm text-muted">Find what creators earned from that customer and cancel it. Only earnings that aren&apos;t paid out yet can be cancelled.</p>
      <form onSubmit={find} className="mt-4 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="ce-email">Customer&apos;s email</label>
        <Input id="ce-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Customer's email" className="w-full sm:w-72" autoComplete="off" required />
        <Button type="submit" variant="outline" loading={busy && !found} disabled={!email.trim()}>Find earnings</Button>
      </form>
      {found && found.items.length === 0 && <p className="mt-4 text-sm font-semibold">No unpaid creator earnings from this customer.</p>}
      {found && found.items.length > 0 && (
        <div className="mt-4 space-y-4">
          <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line text-sm">
            {found.items.map((x) => (
              <li key={x.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                  <input type="checkbox" className="size-4 shrink-0 accent-brand" checked={picked.has(x.id)} onChange={(e) => setPicked((p) => { const n = new Set(p); if (e.target.checked) n.add(x.id); else n.delete(x.id); return n; })} />
                  <span className="min-w-0 flex-1 truncate"><b>{x.creator.displayName}</b> · {x.template?.title ?? "Deleted template"} · {dateTimeIN(x.createdAt)}</span>
                  <span className="font-semibold tabular-nums">{rupees(x.amountPaise)}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-2">
            <label className="w-full text-xs font-semibold text-muted sm:w-72">Reason (only your team sees it)<Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} className="mt-1" /></label>
            <Button type="button" onClick={cancel} loading={busy} disabled={!picked.size || reason.trim().length < 3}>Cancel {picked.size} ({rupees(total)})</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

function PayRow({ d, onDone }: { d: Due; onDone: () => void }) {
  const toast = useToast();
  const ask = useConfirm();
  const [ref, setRef] = useState("");
  const [tax, setTax] = useState("");
  const tdsPaise = Math.round(Number(tax || 0) * 100);
  const taxOk = Number.isFinite(tdsPaise) && tdsPaise >= 0 && tdsPaise < d.availablePaise;
  const send = taxOk ? d.availablePaise - tdsPaise : d.availablePaise;
  const [busy, setBusy] = useState(false);
  const copy = (v: string, what: string) => navigator.clipboard?.writeText(v).then(() => toast.success(`${what} copied`), () => undefined);
  const record = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await ask.confirm({ title: "Record this payout?", message: `You have sent ${rupees(send)} to ${d.upiId}${tdsPaise ? ` and held back ${rupees(tdsPaise)} tax` : ""}.`, confirmLabel: "Yes, record it" }))) return;
    setBusy(true);
    try {
      await api("/api/admin/creators/payouts", { method: "POST", json: { creatorId: d.id, reference: ref, expectedPaise: d.availablePaise, tdsPaise, upiId: d.upiId } });
      toast.success(`Payout to ${d.displayName} recorded`);
      onDone();
    } catch (err) {
      toast.error(err);
      setBusy(false);
    }
  };
  return (
    <li className="grid gap-3 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
      <div className="min-w-0">
        <p className="font-semibold">{d.displayName} <span className="font-normal text-muted">· {d.email}</span></p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <b className="font-display text-xl tabular-nums">Send {rupees(send)}</b>
          {tdsPaise > 0 && taxOk && <span className="text-muted">of {rupees(d.availablePaise)} earned</span>}
          <button type="button" onClick={() => copy(d.upiId, "UPI ID")} className="inline-flex items-center gap-1.5 font-mono hover:text-brand"><Copy className="size-3.5" />{d.upiId}</button>
          <span className="text-muted">PAN <span className="font-mono">{d.pan}</span></span>
        </p>
      </div>
      <form onSubmit={record} className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`tax-${d.id}`}>Tax held back for {d.displayName}</label>
        <Input id={`tax-${d.id}`} inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value.trim())} placeholder="Tax held (₹)" className="w-full sm:w-32" aria-invalid={!taxOk} />
        <label className="sr-only" htmlFor={`ref-${d.id}`}>UPI reference for {d.displayName}</label>
        <Input id={`ref-${d.id}`} value={ref} onChange={(e) => setRef(e.target.value.trim())} placeholder="UPI reference (UTR)" className="w-full sm:w-56" maxLength={40} />
        <Button type="submit" loading={busy} disabled={ref.length < 6 || !taxOk}>Record payout</Button>
      </form>
    </li>
  );
}
