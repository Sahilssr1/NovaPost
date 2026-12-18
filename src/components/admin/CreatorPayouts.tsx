"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Panel, StatusPill, dateTimeIN } from "@/components/admin/ui";
import { rupees } from "@/lib/creator-rules";

type Due = { id: string; displayName: string; email: string; upiId: string; pan: string; status: string; heldPaise: number; availablePaise: number; paidPaise: number; downloads: number };
type Hist = { id: string; amountPaise: number; upiId: string; reference: string; createdAt: string; creator: { displayName: string } };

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
              <li>Send the exact amount to the creator's UPI ID from your bank or UPI app.</li>
              <li>Copy the UPI reference number (UTR) from the payment receipt.</li>
              <li>Paste it below and click “Record payout”. The creator gets an email.</li>
            </ol>
            <ul className="divide-y divide-line">{ready.map((d) => <PayRow key={d.id} d={d} onDone={load} />)}</ul>
          </>
        )}
      </Panel>

      {later.length > 0 && (
        <Panel title="Still building up">
          <ul className="divide-y divide-line text-sm">
            {later.map((d) => (
              <li key={d.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span className="font-semibold">{d.displayName} <StatusPill status={d.status} /></span>
                <span className="text-muted">Ready {rupees(d.availablePaise)} · on hold {rupees(d.heldPaise)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Recent payouts">
        {data.history.length === 0 ? (
          <p className="text-sm text-muted">No payouts recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wide text-muted"><th className="py-2 font-semibold">Date</th><th className="font-semibold">Creator</th><th className="font-semibold">UPI ID</th><th className="font-semibold">Reference</th><th className="text-right font-semibold">Amount</th></tr></thead>
              <tbody className="divide-y divide-line">
                {data.history.map((h) => (
                  <tr key={h.id}><td className="py-2.5">{dateTimeIN(h.createdAt)}</td><td>{h.creator.displayName}</td><td className="font-mono">{h.upiId}</td><td className="font-mono">{h.reference}</td><td className="text-right font-semibold tabular-nums">{rupees(h.amountPaise)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function PayRow({ d, onDone }: { d: Due; onDone: () => void }) {
  const toast = useToast();
  const ask = useConfirm();
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const copy = (v: string, what: string) => navigator.clipboard?.writeText(v).then(() => toast.success(`${what} copied`), () => undefined);
  const record = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await ask.confirm({ title: "Record this payout?", message: `You have sent ${rupees(d.availablePaise)} to ${d.upiId}.`, confirmLabel: "Yes, record it" }))) return;
    setBusy(true);
    try {
      await api("/api/admin/creators/payouts", { method: "POST", json: { creatorId: d.id, reference: ref, expectedPaise: d.availablePaise } });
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
          <b className="font-display text-xl tabular-nums">{rupees(d.availablePaise)}</b>
          <button type="button" onClick={() => copy(d.upiId, "UPI ID")} className="inline-flex items-center gap-1.5 font-mono hover:text-brand"><Copy className="size-3.5" />{d.upiId}</button>
          <span className="text-muted">PAN <span className="font-mono">{d.pan}</span></span>
        </p>
      </div>
      <form onSubmit={record} className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`ref-${d.id}`}>UPI reference for {d.displayName}</label>
        <Input id={`ref-${d.id}`} value={ref} onChange={(e) => setRef(e.target.value.trim())} placeholder="UPI reference (UTR)" className="w-full sm:w-56" maxLength={40} />
        <Button type="submit" loading={busy} disabled={ref.length < 6}>Record payout</Button>
      </form>
    </li>
  );
}
