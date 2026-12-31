"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";

export function CancelSubButton({ id, label, onDone }: { id: string; label: string; onDone?: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function cancel() {
    setBusy(true);
    try {
      await api("/api/admin/subscriptions", { method: "POST", json: { action: "cancel", subscriptionId: id } });
      toast.success(`Cancelled ${label}`);
      setOpen(false);
      onDone?.();
      router.refresh();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#C2392F] hover:bg-coral-soft">
        Cancel
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Cancel this subscription?">
        <p className="text-sm text-muted">{label} ends now and the user goes back to the Free plan. No money is sent back by this. To send money back, use Refund in the Payments list below: a full refund also ends the plan. If someone earned a referral reward or commission for this plan, it is taken back (you can change this in Referral &amp; Affiliate, Settings).</p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
            Keep it
          </button>
          <button disabled={busy} onClick={cancel} className="rounded-xl bg-[#D92D20] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B42318] disabled:opacity-50">
            Cancel subscription
          </button>
        </div>
      </Modal>
    </>
  );
}
