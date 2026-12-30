"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, formatINR } from "@/lib/client";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

type Info = { name: string; email: string; what: string; amountPaise: number; refundedPaise: number; days: number; creditsUsed: number; creditsLeft: number; creditsBack: number; isPlan: boolean };
type Done = { full: boolean; pending: boolean; creditsTaken: number; mailed: boolean };

const URL = "/api/admin/payments/refund";
const REFUND_DAYS = 7; // the refund policy page

/** Refund next to a paid payment: shows what the customer paid and used, then sends the money back through Razorpay. */
export function RefundButton({ id, onDone }: { id: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#C2392F] hover:bg-coral-soft">
        Refund
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Refund this payment">
        <RefundForm id={id} close={() => setOpen(false)} onDone={onDone} />
      </Modal>
    </>
  );
}

function RefundForm({ id, close, onDone }: { id: string; close: () => void; onDone: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [part, setPart] = useState(false);
  const [rupees, setRupees] = useState("");
  const [credits, setCredits] = useState("0");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  // one key per opened box: Razorpay makes only one refund for it, however often it is sent
  const [key] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join(""));
  useEffect(() => {
    api<Info>(URL, { method: "POST", json: { action: "check", paymentId: id } }).then(setInfo, (e: Error) => setError(e.message));
  }, [id]);

  if (!info) return error ? <p role="alert" className="text-sm text-[#C2392F]">{error}</p> : <p className="text-sm text-muted">Checking with Razorpay…</p>;
  const left = info.amountPaise - info.refundedPaise;
  if (left <= 0) return <p className="text-sm text-muted">The full amount is already refunded in Razorpay. This page changes to REFUNDED when Razorpay confirms it, usually within a few minutes.</p>;

  const amount = part ? Math.round(Number(rupees) * 100) : left;
  const isFull = amount === left;
  const amountOk = Number.isFinite(amount) && amount >= 100 && amount <= left;
  const creditsOk = /^\d+$/.test(credits) && Number(credits) <= info.creditsBack;
  const late = info.days > REFUND_DAYS;

  async function refund() {
    setBusy(true);
    setError("");
    try {
      const r = await api<Done>(URL, { method: "POST", json: { action: "refund", paymentId: id, amountPaise: amount, refundedBefore: info!.refundedPaise, credits: isFull ? 0 : Number(credits), reason, key } });
      toast.success(`${formatINR(amount)} refunded${r.pending ? ". Razorpay is still working on it" : ""}${r.mailed ? ". The customer got an email" : ". The email to the customer could not be sent"}`);
      close();
      onDone();
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void refund(); }} className="space-y-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-2xl bg-paper p-4 text-sm">
        <dt className="text-muted">Customer</dt>
        <dd className="min-w-0 break-words font-semibold">{info.name}<span className="block text-xs font-normal text-muted">{info.email}</span></dd>
        <dt className="text-muted">Paid for</dt>
        <dd className="font-semibold">{info.what} · {formatINR(info.amountPaise)}</dd>
        {info.refundedPaise > 0 && <><dt className="text-muted">Refunded before</dt><dd className="font-semibold">{formatINR(info.refundedPaise)}</dd></>}
        <dt className="text-muted">Paid</dt>
        <dd className="font-semibold">{info.days === 0 ? "Today" : info.days === 1 ? "1 day ago" : `${info.days} days ago`}</dd>
        <dt className="text-muted">Credits used since</dt>
        <dd className="font-semibold">{info.creditsUsed}</dd>
      </dl>
      {(late || info.creditsUsed > 0) && (
        <p className="rounded-xl bg-[#FFF4D6] px-3.5 py-2.5 text-sm text-[#6B4A00]">
          Your refund policy doesn’t cover this: {[late && `it was paid more than ${REFUND_DAYS} days ago`, info.creditsUsed > 0 && "the customer has used credits since paying"].filter(Boolean).join(" and ")}. You can still refund it, for example after a double payment.
        </p>
      )}
      <fieldset className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
        <legend className="sr-only">How much</legend>
        <label className="inline-flex items-center gap-2"><input type="radio" name="kind" checked={!part} onChange={() => setPart(false)} className="size-4 accent-brand" /> {info.refundedPaise ? "The rest" : "Full refund"} ({formatINR(left)})</label>
        <label className="inline-flex items-center gap-2"><input type="radio" name="kind" checked={part} onChange={() => setPart(true)} className="size-4 accent-brand" /> Part of it</label>
      </fieldset>
      {part && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount in ₹" htmlFor="rf-amount" error={rupees && !amountOk ? `Between ₹1 and ${formatINR(left)}` : undefined}>
            <Input id="rf-amount" type="number" inputMode="decimal" min={1} max={left / 100} step="0.01" required value={rupees} onChange={(e) => setRupees(e.target.value)} />
          </Field>
          {info.creditsBack > 0 && !isFull && (
            <Field label="Credits to take back" htmlFor="rf-credits" hint={`Up to ${info.creditsBack}. The customer has ${info.creditsLeft} bought credits.`} error={creditsOk ? undefined : `Between 0 and ${info.creditsBack}`}>
              <Input id="rf-credits" type="number" inputMode="numeric" min={0} max={info.creditsBack} step={1} required value={credits} onChange={(e) => setCredits(e.target.value)} />
            </Field>
          )}
        </div>
      )}
      <Field label="Reason" htmlFor="rf-reason" hint="Only your team sees this.">
        <Textarea id="rf-reason" rows={2} required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <p className="text-sm text-muted">
        {isFull ? (info.isPlan ? "The plan time from this payment ends." : "The credits from this payment that are still there are taken back.") : info.isPlan ? "The customer keeps the plan." : "The customer keeps the other credits."} The money goes back the way it was paid, in about 5–7 working days, and the customer gets an email. This can’t be undone.
      </p>
      {error && <p role="alert" className="text-sm font-semibold text-[#C2392F]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={close} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">Close</button>
        <button disabled={busy || !amountOk || (!isFull && !creditsOk) || reason.trim().length < 3} className="rounded-xl bg-[#D92D20] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B42318] disabled:opacity-50">
          {busy ? "Refunding…" : amountOk ? `Refund ${formatINR(amount)}` : "Refund"}
        </button>
      </div>
    </form>
  );
}
