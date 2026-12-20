"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";

/** "Make a copy to edit": an editable copy in the visitor's own account (asks them to log in first). */
export function CopySharedButton({ token, signedIn }: { token: string; signedIn: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!signedIn) return router.push(`/login?next=${encodeURIComponent(`/s/${token}`)}`);
    setBusy(true);
    try {
      const r = await api<{ design: { id: string } }>(`/api/shared/${token}/copy`, { method: "POST" });
      router.push(`/editor/${r.design.id}`);
    } catch (e) {
      toast.error(e);
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={go} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-60">
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />} Make a copy to edit
    </button>
  );
}
