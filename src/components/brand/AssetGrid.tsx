"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Images, Loader2, Star, X } from "lucide-react";
import { api, cn } from "@/lib/client";
import type { BrandAsset } from "@/lib/brand";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

type Upload = { id: string; name: string; url: string; width: number | null; height: number | null };
const toAsset = (u: Upload): BrandAsset => ({ url: u.url, name: u.name.replace(/\.[a-z0-9]{2,5}$/i, ""), width: u.width, height: u.height });

/** See-through pictures lie on a light checkerboard, in dark mode too, so dark logos stay visible. */
export const CHECKERS = "bg-[repeating-conic-gradient(#EEF0F4_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]";

/** Pictures of a brand kit (logos, photos or graphics): upload, drop, or pick from earlier uploads. */
export function AssetGrid({ items, max, noun, onAdd, onRemove, mainUrl, onMain, cover }: {
  items: BrandAsset[]; max: number; noun: { one: string; many: string }; onAdd: (a: BrandAsset[]) => void; onRemove: (url: string) => void;
  /** logos only: the one that is used first */
  mainUrl?: string; onMain?: (url: string) => void;
  /** photos fill their tile; logos and graphics are shown whole */
  cover?: boolean;
}) {
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const room = max - items.length;

  const upload = async (files: File[]) => {
    const list = files.filter((f) => f.type.startsWith("image/"));
    if (list.length > room) toast.info(`A brand kit holds up to ${max} ${noun.many}.`);
    for (const f of list.slice(0, Math.max(0, room))) {
      setBusy((n) => n + 1);
      try {
        const fd = new FormData();
        fd.append("file", f);
        const r = await api<{ upload: Upload }>("/api/uploads", { method: "POST", body: fd });
        onAdd([toAsset(r.upload)]);
      } catch (e) {
        toast.error(e);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void upload(Array.from(e.dataTransfer.files)); }}
      className={cn("rounded-2xl transition", drag && "outline-2 outline-dashed outline-offset-4 outline-brand")}
    >
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((a) => (
          <li key={a.url} className="group relative min-w-0">
            <div className={cn("grid aspect-[4/3] grid-rows-1 place-items-center overflow-hidden rounded-2xl", CHECKERS, a.url === mainUrl ? "ring-2 ring-brand" : "ring-1 ring-line")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt={a.name || noun.one} loading="lazy" className={cover ? "size-full object-cover" : "max-h-full max-w-full object-contain p-3"} />
            </div>
            {a.url === mainUrl && <span className="absolute left-2 top-2 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">Main</span>}
            <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
              {onMain && a.url !== mainUrl && (
                <button type="button" onClick={() => onMain(a.url)} title="Use as the main logo" aria-label="Use as the main logo" className="grid size-8 place-items-center rounded-full bg-night text-white shadow hover:text-sun"><Star className="size-4" /></button>
              )}
              <button type="button" onClick={() => onRemove(a.url)} title="Take out of the kit" aria-label={`Take ${a.name || noun.one} out of the kit`} className="grid size-8 place-items-center rounded-full bg-night text-white shadow hover:text-coral"><X className="size-4" /></button>
            </div>
            <p className="mt-1.5 truncate text-xs text-muted" title={a.name}>{a.name || noun.one}</p>
          </li>
        ))}
        {room > 0 && (
          <li>
            <button type="button" onClick={() => input.current?.click()} className="grid aspect-[4/3] w-full place-items-center rounded-2xl border-2 border-dashed border-line px-2 text-center text-sm font-semibold text-muted transition hover:border-brand hover:text-brand">
              <span className="flex flex-col items-center gap-1.5">
                {busy ? <Loader2 className="size-6 animate-spin text-brand" /> : <ImagePlus className="size-6" />}
                {busy ? "Uploading…" : `Add ${noun.many}`}
              </span>
            </button>
          </li>
        )}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {room > 0 && <button type="button" onClick={() => setPicking(true)} className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><Images className="size-4" /> Choose from my uploads</button>}
        <span>{items.length} of {max}</span>
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" multiple hidden onChange={(e) => { void upload(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <Modal open={picking} onClose={() => setPicking(false)} title="Choose from my uploads" width="max-w-2xl">
        <UploadPicker have={items} room={room} onDone={(list) => { onAdd(list); setPicking(false); }} />
      </Modal>
    </div>
  );
}

function UploadPicker({ have, room, onDone }: { have: BrandAsset[]; room: number; onDone: (a: BrandAsset[]) => void }) {
  const [items, setItems] = useState<Upload[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const toast = useToast();
  useEffect(() => {
    api<{ items: Upload[] }>("/api/uploads")
      .then((r) => setItems(r.items))
      .catch((e) => {
        toast.error(e);
        setItems([]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!items) return <Loader2 className="mx-auto my-10 size-6 animate-spin text-brand" />;
  const left = items.filter((u) => !have.some((h) => h.url === u.url));
  if (!left.length) return <p className="py-8 text-center text-muted">{items.length ? "All your uploads are already here." : "You haven't uploaded any pictures yet."}</p>;
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < room ? [...c, id] : c));
  return (
    <>
      <ul className="grid max-h-[55dvh] grid-cols-3 gap-3 overflow-y-auto p-1 sm:grid-cols-4">
        {left.map((u) => {
          const on = chosen.includes(u.id);
          return (
            <li key={u.id}>
              <button type="button" aria-pressed={on} aria-label={u.name} onClick={() => toggle(u.id)} className={cn("relative grid aspect-square w-full grid-rows-1 place-items-center overflow-hidden rounded-xl", CHECKERS, on ? "ring-3 ring-brand" : "ring-1 ring-line hover:ring-ink/30")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u.url} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                {on && <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-brand text-white"><Check className="size-4" /></span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 flex justify-end">
        <Button disabled={!chosen.length} onClick={() => onDone(left.filter((u) => chosen.includes(u.id)).map(toAsset))}>Add {chosen.length || ""}</Button>
      </div>
    </>
  );
}
