"use client";
import { useRef, useState } from "react";
import { ImagePlus, Trash2, UploadCloud, Images } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

type U = { id: string; name: string; url: string; size: number; width: number | null; height: number | null; createdAt: string };
const mb = (b: number) => (b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0);

export function UploadsManager({ initial, limitMb, planName }: { initial: U[]; limitMb: number; planName: string }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);
  const [deleting, setDeleting] = useState<U | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const used = items.reduce((a, u) => a + u.size, 0);
  const pct = Math.min(100, (used / (limitMb * 1024 * 1024)) * 100);

  const upload = async (files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      setBusy((n) => n + 1);
      try {
        const fd = new FormData();
        fd.append("file", f);
        const r = await api<{ upload: U & { createdAt: string } }>("/api/uploads", { method: "POST", body: fd });
        setItems((x) => [r.upload, ...x]);
      } catch (e) {
        toast.error(e);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };
  const remove = async () => {
    if (!deleting) return;
    try {
      await api(`/api/uploads/${deleting.id}`, { method: "DELETE" });
      setItems((x) => x.filter((u) => u.id !== deleting.id));
      setDeleting(null);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <>
      <div className="mb-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
          className={cn("flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed px-6 py-8 text-center transition", drag ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-brand/50")}
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand"><UploadCloud className="size-6" /></span>
          <span className="font-semibold">{busy ? `Uploading ${busy} file${busy > 1 ? "s" : ""}…` : "Drop images here or click to upload"}</span>
          <span className="text-sm text-muted">PNG, JPG, WebP, GIF or SVG · up to 10 MB each</span>
        </button>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple hidden onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
        <div className="rounded-3xl border border-line bg-white p-5">
          <p className="text-sm font-semibold">Storage</p>
          <p className="mt-1 font-display text-2xl font-bold">{mb(used)} <span className="text-base font-semibold text-muted">/ {limitMb} MB</span></p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
            <div className={cn("h-full rounded-full", pct > 90 ? "bg-coral" : "bg-brand")} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">{planName} plan · {items.length} file{items.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Images />} title="No uploads yet" body="Upload your logo and product photos once — then drop them into any design.">
          <Button onClick={() => input.current?.click()}><ImagePlus className="size-4" /> Upload images</Button>
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((u) => (
            <li key={u.id} className="group min-w-0">
              <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#F1F3F7_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-2 ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img decoding="async" src={u.url} alt={u.name} loading="lazy" className="max-h-full max-w-full object-contain" />
                <button type="button" onClick={() => setDeleting(u)} aria-label={`Delete ${u.name}`} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-white/95 text-red-600 shadow opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <p className="mt-1.5 truncate text-sm font-medium" title={u.name}>{u.name}</p>
              <p className="text-xs text-muted">{u.width && u.height ? `${u.width}×${u.height} · ` : ""}{mb(u.size)} MB</p>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete this image?">
        <p className="text-muted">“{deleting?.name}” will be permanently deleted. Designs that already use it may show a blank image.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button onClick={remove} className="!bg-red-600 hover:!bg-red-700">Delete</Button>
        </div>
      </Modal>
    </>
  );
}
