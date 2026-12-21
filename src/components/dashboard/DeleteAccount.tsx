"use client";
import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

/** Settings → Delete my account. The user types DELETE; then everything they made is removed and they're logged out. */
export function DeleteAccount({ staff, counts }: { staff: boolean; counts: { designs: number; uploads: number; credits: number } }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = text.trim().toUpperCase() === "DELETE";

  const remove = async () => {
    setBusy(true);
    try {
      await api("/api/account", { method: "DELETE", json: { confirm: text } });
      window.location.href = "/?deleted=1";
    } catch (e) {
      toast.error(e);
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 rounded-3xl border border-red-200 bg-white p-5 sm:p-6" aria-labelledby="delete-account">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600"><Trash2 className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="delete-account" className="font-display text-lg font-bold">Delete my account</h2>
          <p className="mt-0.5 text-sm text-muted">Permanently removes your account, designs, uploads and brand kits. This can&apos;t be undone.</p>
          {staff ? (
            <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm">This is a staff account. Ask the site owner to remove your staff access first.</p>
          ) : !open ? (
            <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              Delete my account…
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex gap-2 rounded-2xl bg-red-50 p-3 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <ul className="space-y-1">
                  <li>{counts.designs} design{counts.designs === 1 ? "" : "s"} and {counts.uploads} upload{counts.uploads === 1 ? "" : "s"} will be deleted.</li>
                  {counts.credits > 0 && <li>Your {counts.credits.toLocaleString("en-IN")} credits will be lost (no refund).</li>}
                  <li>Payment records are kept without your name or email, as tax law requires.</li>
                </ul>
              </div>
              <label className="block text-sm font-medium">
                Type <b>DELETE</b> to confirm
                <Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="characters" aria-label="Type DELETE to confirm" className="mt-1.5 max-w-xs" />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={remove} disabled={!ready} loading={busy} className="!bg-red-600 hover:!bg-red-700">Delete my account forever</Button>
                <button type="button" onClick={() => { setOpen(false); setText(""); }} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
