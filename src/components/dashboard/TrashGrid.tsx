"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

type T = { id: string; title: string; thumb: string; daysLeft: number };

export function TrashGrid({ initial }: { initial: T[] }) {
  const [items, setItems] = useState(initial);
  /** what the "delete forever" box is asking about: one design, or everything */
  const [asking, setAsking] = useState<T | "all" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const router = useRouter();
  useEffect(() => setItems(initial), [initial]);

  const restore = async (d: T) => {
    setBusy(d.id);
    try {
      await api(`/api/designs/${d.id}/restore`, { method: "POST" });
      setItems((x) => x.filter((y) => y.id !== d.id));
      toast.success(`“${d.title}” is back in My designs`);
      router.refresh();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };
  const removeForever = async () => {
    if (!asking) return;
    setBusy("forever");
    try {
      if (asking === "all") await api("/api/designs/trash", { method: "DELETE" });
      else await api(`/api/designs/${asking.id}?forever=1`, { method: "DELETE" });
      setItems((x) => (asking === "all" ? [] : x.filter((y) => y.id !== asking.id)));
      toast.success(asking === "all" ? "Trash emptied" : "Design deleted forever");
      setAsking(null);
      router.refresh();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  if (!items.length)
    return (
      <EmptyState icon={<Trash2 />} title="Trash is empty" body="When you delete a design, you can get it back from here.">
        <ButtonLink href="/dashboard">Go to my designs</ButtonLink>
      </EmptyState>
    );

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{items.length} {items.length === 1 ? "design" : "designs"}</p>
        <Button variant="outline" size="sm" onClick={() => setAsking("all")}><Trash2 className="size-4" /> Empty Trash</Button>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((d) => (
          <li key={d.id} className="min-w-0">
            <div className="grid aspect-[4/3] grid-rows-1 place-items-center overflow-hidden rounded-2xl bg-[#EEEAF8] p-3 ring-1 ring-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img decoding="async" src={d.thumb} alt="" loading="lazy" className="max-h-full max-w-full rounded-md object-contain opacity-80 shadow-sm" />
            </div>
            <p className="mt-2 truncate text-sm font-semibold">{d.title}</p>
            <p className="text-xs text-muted">{d.daysLeft <= 1 ? "Removed within a day" : `${d.daysLeft} days left`}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={!!busy} onClick={() => restore(d)} className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-xs font-semibold hover:border-brand disabled:opacity-50">
                <RotateCcw className="size-3.5" /> {busy === d.id ? "Restoring…" : "Restore"}
              </button>
              <button type="button" disabled={!!busy} onClick={() => setAsking(d)} aria-label={`Delete ${d.title} forever`} title="Delete forever" className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-white text-red-600 hover:border-red-400 disabled:opacity-50">
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Modal open={!!asking} onClose={() => setAsking(null)} title={asking === "all" ? "Empty Trash?" : "Delete forever?"}>
        <p className="text-muted">{asking === "all" ? `All designs in the Trash (${items.length}) will be deleted for good.` : `“${asking?.title}” will be deleted for good.`} This can&apos;t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAsking(null)}>Cancel</Button>
          <Button onClick={removeForever} loading={busy === "forever"} className="!bg-red-600 hover:!bg-red-700">Delete forever</Button>
        </div>
      </Modal>
    </>
  );
}
