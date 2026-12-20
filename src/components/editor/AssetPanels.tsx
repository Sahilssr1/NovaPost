"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, Wallpaper, ExternalLink, KeyRound } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";
import { imageEl } from "./ops";
import { SearchBox } from "./LeftPanel";

type Upload = { id: string; name: string; url: string; width: number | null; height: number | null; size: number };

/** Place an image: replaces the target element (when replacing) or adds a new one. */
function usePlaceImage() {
  const { replaceTarget, setReplaceTarget } = useEditorCtx();
  return useCallback(
    (src: string, natural: { width?: number | null; height?: number | null }, extra: Record<string, unknown> = {}) => {
      const st = useEditor.getState();
      const els = st.doc.pages[st.pageIndex].elements;
      // an empty photo frame / photo slot that is selected gets filled, like replacing it
      const sel = st.selected.length === 1 ? els.find((e) => e.id === st.selected[0]) : undefined;
      const target = replaceTarget && els.some((e) => e.id === replaceTarget) ? replaceTarget : sel?.type === "image" && sel.placeholder && !sel.qr && !sel.lottie ? sel.id : null;
      if (target) {
        st.updateElements([target], { src, crop: undefined, placeholder: false, ...extra } as never);
        st.select([target]);
        setReplaceTarget(null);
        return;
      }
      st.addElements([imageEl(st.doc, src, natural, extra)]);
    },
    [replaceTarget, setReplaceTarget],
  );
}

const setAsBackground = (src: string) => useEditor.getState().setBackground({ type: "image", src });

function ReplaceBanner() {
  const { replaceTarget, setReplaceTarget } = useEditorCtx();
  if (!replaceTarget) return null;
  return (
    <div className="flex items-center justify-between rounded-xl bg-sun/40 px-3 py-2 text-xs font-medium">
      Choose an image to replace the selected one
      <button type="button" onClick={() => setReplaceTarget(null)} className="font-semibold underline">Cancel</button>
    </div>
  );
}

function ImageTile({ src, alt, onPick, onBg, footer, onDelete }: { src: string; alt: string; onPick: () => void; onBg: () => void; footer?: React.ReactNode; onDelete?: () => void }) {
  return (
    <div className="group relative mb-2 break-inside-avoid overflow-hidden rounded-xl bg-paper ring-1 ring-line hover:ring-brand">
      <button type="button" onClick={onPick} className="block w-full" title={`Add ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} loading="lazy" className="w-full" />
      </button>
      <div className="absolute right-1 top-1 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
        <button type="button" onClick={onBg} title="Set as background" aria-label="Set as background" className="grid size-7 place-items-center rounded-lg bg-white/90 shadow hover:bg-white"><Wallpaper className="size-3.5" /></button>
        {onDelete && <button type="button" onClick={onDelete} title="Delete" aria-label="Delete upload" className="grid size-7 place-items-center rounded-lg bg-white/90 text-coral shadow hover:bg-white"><Trash2 className="size-3.5" /></button>}
      </div>
      {footer}
    </div>
  );
}

/* ---------------- uploads ---------------- */

export function UploadsPanel() {
  const [items, setItems] = useState<Upload[] | null>(null);
  const [used, setUsed] = useState(0);
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const ask = useConfirm();
  const place = usePlaceImage();

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: Upload[]; usedBytes: number }>("/api/uploads");
      setItems(r.items);
      setUsed(r.usedBytes);
    } catch (e) {
      toast.error(e);
      setItems([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => void load(), [load]);

  const upload = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      setBusy((b) => b + 1);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/uploads", { method: "POST", body: fd });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw Object.assign(new Error(j.error ?? "Upload failed"), { status: res.status, code: j.code });
        setItems((cur) => [j.upload, ...(cur ?? [])]);
        setUsed((u) => u + j.upload.size);
      } catch (e) {
        toast.error(e);
      } finally {
        setBusy((b) => b - 1);
      }
    }
  };

  const remove = async (u: Upload) => {
    if (!(await ask.confirm({ title: "Delete this upload?", message: `“${u.name}” will be deleted. Designs already using it will show a blank space.`, confirmLabel: "Delete", danger: true }))) return;
    try {
      await api(`/api/uploads/${u.id}`, { method: "DELETE" });
      setItems((cur) => cur?.filter((x) => x.id !== u.id) ?? null);
      setUsed((x) => x - u.size);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div
      className="space-y-3"
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
      }}
    >
      <ReplaceBanner />
      <button type="button" onClick={() => input.current?.click()} className={cn("flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed py-5 text-sm font-semibold transition", drag ? "border-brand bg-brand/5" : "border-line hover:border-brand")}>
        {busy ? <Loader2 className="size-5 animate-spin text-brand" /> : <ImagePlus className="size-5 text-brand" />}
        {busy ? "Uploading…" : "Upload images"}
        <span className="text-xs font-normal text-muted">PNG, JPG, WebP, GIF, SVG · up to 10 MB · or drop here</span>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      <p className="text-xs text-muted">{(used / 1024 / 1024).toFixed(1)} MB used</p>
      {items === null ? (
        <Loader2 className="mx-auto size-5 animate-spin text-muted" />
      ) : items.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">Your uploads will appear here — logos, product photos, anything you own.</p>
      ) : (
        <div className="columns-2 gap-2">
          {items.map((u) => (
            <ImageTile key={u.id} src={u.url} alt={u.name} onPick={() => place(u.url, u)} onBg={() => setAsBackground(u.url)} onDelete={() => remove(u)} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- licensed photos ---------------- */

type Provider = { id: string; name: string; enabled: boolean; needsKey?: string };
type Result = { provider: string; externalId: string; title: string; thumbUrl: string; width?: number; height?: number; licenseCode: string; creator?: string; sourceUrl?: string };

const LICENSE_LABEL: Record<string, string> = { "CC0-1.0": "CC0", "PDM-1.0": "Public domain", "CC-BY-4.0": "CC BY", "CC-BY-SA-4.0": "CC BY-SA", PIXABAY: "Pixabay", UNSPLASH: "Unsplash", PEXELS: "Pexels" };

export function PhotosPanel() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [provider, setProvider] = useState("openverse");
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const toast = useToast();
  const place = usePlaceImage();

  useEffect(() => {
    api<{ providers: Provider[] }>("/api/assets/search").then((r) => setProviders(r.providers)).catch(() => {});
  }, []);

  const run = useCallback(
    async (term: string, p: number, prov: string) => {
      if (!term.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const r = await api<{ results: Result[]; hasMore: boolean }>(`/api/assets/search?provider=${prov}&q=${encodeURIComponent(term)}&page=${p}`);
        setResults((cur) => (p === 1 ? r.results : [...cur, ...r.results]));
        setHasMore(r.hasMore);
        setPage(p);
      } catch (e) {
        setError((e as Error).message);
        if (p === 1) setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const pick = async (r: Result, asBg = false) => {
    setImporting(r.externalId);
    try {
      const res = await api<{ asset: { id: string; url: string; width: number | null; height: number | null; attribution: string | null; license: { requiresAttribution: boolean; name: string } } }>("/api/assets/import", { method: "POST", json: { provider: r.provider, externalId: r.externalId } });
      if (asBg) setAsBackground(res.asset.url);
      else place(res.asset.url, res.asset, { assetId: res.asset.id, name: r.title.slice(0, 120) });
      if (res.asset.license.requiresAttribution) toast.info(`Credit required: ${res.asset.attribution ?? r.creator ?? r.title} (${res.asset.license.name}). Add it to your caption or design.`);
    } catch (e) {
      toast.error(e);
    } finally {
      setImporting(null);
    }
  };

  const current = providers.find((p) => p.id === provider);

  return (
    <div className="space-y-3">
      <ReplaceBanner />
      <div className="flex flex-wrap gap-1.5">
        {(providers.length ? providers : [{ id: "openverse", name: "Openverse", enabled: true }]).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setProvider(p.id);
              setResults([]);
              if (p.enabled && submitted) run(submitted, 1, p.id);
            }}
            className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1", provider === p.id ? "bg-ink text-white ring-ink" : "ring-line hover:ring-ink/30", !p.enabled && "opacity-60")}
          >
            {!p.enabled && <KeyRound className="size-3" />}
            {p.name}
          </button>
        ))}
      </div>
      {current && !current.enabled ? (
        <div className="rounded-xl bg-paper p-3 text-xs text-ink/80 ring-1 ring-line">
          <strong>{current.name}</strong> needs an API key. Add <code className="rounded bg-ink/5 px-1">{current.needsKey}</code> to <code className="rounded bg-ink/5 px-1">.env</code> and restart the server. Openverse and Wikimedia work without keys.
        </div>
      ) : (
        <>
          <SearchBox value={q} onChange={setQ} placeholder="Search free-to-use photos" onSubmit={() => { setSubmitted(q); run(q, 1, provider); }} />
          <p className="text-[11px] text-muted">Only commercially usable licences are shown. Images are saved to your library with their licence and credit.</p>
          {error && <p className="rounded-lg bg-coral/10 px-3 py-2 text-xs text-coral">{error}</p>}
          {!submitted && !loading && (
            <div className="flex flex-wrap gap-1.5">
              {["diwali lamps", "rangoli", "indian food", "flowers", "office", "wedding", "shop", "festival", "nature", "city"].map((t) => (
                <button key={t} type="button" onClick={() => { setQ(t); setSubmitted(t); run(t, 1, provider); }} className="rounded-full bg-paper px-2.5 py-1 text-xs ring-1 ring-line hover:ring-brand">{t}</button>
              ))}
            </div>
          )}
          <div className="columns-2 gap-2">
            {results.map((r) => (
              <ImageTile
                key={`${r.provider}:${r.externalId}`}
                src={r.thumbUrl}
                alt={r.title}
                onPick={() => pick(r)}
                onBg={() => pick(r, true)}
                footer={
                  <div className="flex items-center justify-between gap-1 px-1.5 py-1 text-[10px] text-muted">
                    <span className="truncate">{importing === r.externalId ? "Importing…" : r.creator ?? r.title}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="rounded bg-mint px-1 font-semibold text-ink">{LICENSE_LABEL[r.licenseCode] ?? r.licenseCode}</span>
                      {r.sourceUrl && <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label="Source"><ExternalLink className="size-3" /></a>}
                    </span>
                  </div>
                }
              />
            ))}
          </div>
          {loading && <Loader2 className="mx-auto size-5 animate-spin text-muted" />}
          {!loading && hasMore && <button type="button" onClick={() => run(submitted, page + 1, provider)} className="w-full rounded-xl py-2 text-sm font-semibold text-brand ring-1 ring-line hover:ring-brand">Load more</button>}
          {!loading && submitted && results.length === 0 && !error && <p className="text-center text-sm text-muted">No results. Try another word.</p>}
        </>
      )}
    </div>
  );
}

/* ---------------- Pixabay illustrations & clip-art (Elements → Stickers) ---------------- */

const ART_TOPICS = ["diwali", "diya", "rangoli", "mandala", "holi", "ganesha", "rakhi", "flowers", "floral frame", "birthday", "wedding", "sale", "christmas", "eid", "food", "cartoon"];

export function PixabayArtPanel() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [type, setType] = useState<"vector" | "illustration">("vector");
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const toast = useToast();
  const place = usePlaceImage();

  useEffect(() => {
    api<{ providers: Provider[] }>("/api/assets/search")
      .then((r) => setEnabled(!!r.providers.find((p) => p.id === "pixabay")?.enabled))
      .catch(() => setEnabled(false));
  }, []);

  const run = useCallback(async (term: string, p: number, t: "vector" | "illustration") => {
    if (!term.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ results: Result[]; hasMore: boolean }>(`/api/assets/search?provider=pixabay&type=${t}&q=${encodeURIComponent(term)}&page=${p}`);
      setResults((cur) => (p === 1 ? r.results : [...cur, ...r.results]));
      setHasMore(r.hasMore);
      setPage(p);
    } catch (e) {
      setError((e as Error).message);
      if (p === 1) setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const search = (term: string, t = type) => {
    setQ(term);
    setSubmitted(term);
    run(term, 1, t);
  };

  const pick = async (r: Result) => {
    setImporting(r.externalId);
    try {
      const res = await api<{ asset: { id: string; url: string; width: number | null; height: number | null } }>("/api/assets/import", { method: "POST", json: { provider: r.provider, externalId: r.externalId } });
      place(res.asset.url, res.asset, { assetId: res.asset.id, name: r.title.split(",")[0].slice(0, 120) });
    } catch (e) {
      toast.error(e);
    } finally {
      setImporting(null);
    }
  };

  if (enabled === null) return <Loader2 className="mx-auto size-5 animate-spin text-muted" />;
  if (!enabled)
    return (
      <div className="rounded-xl bg-paper p-3 text-xs text-ink/80 ring-1 ring-line">
        Clip-art and illustrations aren&apos;t switched on yet. Use the 3D &amp; colour icons for now.
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5">
        {([["vector", "Clip-art"], ["illustration", "Illustrations"]] as const).map(([t, label]) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setType(t);
              if (submitted) run(submitted, 1, t);
            }}
            className={cn("rounded-full px-3 py-1 text-xs font-medium ring-1", type === t ? "bg-ink text-white ring-ink" : "ring-line hover:ring-ink/30")}
          >
            {label}
          </button>
        ))}
      </div>
      <SearchBox value={q} onChange={setQ} placeholder={type === "vector" ? "Search clip-art (diya, frame…)" : "Search illustrations"} onSubmit={() => search(q)} />
      <div className="flex flex-wrap gap-1.5">
        {ART_TOPICS.map((t) => (
          <button key={t} type="button" onClick={() => search(t)} className={cn("rounded-full px-2.5 py-1 text-xs ring-1 hover:ring-brand", submitted === t ? "bg-brand/10 text-brand ring-brand/40" : "bg-paper ring-line")}>{t}</button>
        ))}
      </div>
      {error && <p className="rounded-lg bg-coral/10 px-3 py-2 text-xs text-coral">{error}</p>}
      {!submitted && !loading && <p className="text-center text-xs text-muted">Pick a topic or search to see artwork.</p>}
      <div className="columns-2 gap-2">
        {results.map((r) => (
          <div key={r.externalId} className="mb-2 break-inside-avoid overflow-hidden rounded-xl bg-[repeating-conic-gradient(#0000000d_0_25%,transparent_0_50%)] bg-[length:14px_14px] ring-1 ring-line hover:ring-brand">
            <button type="button" onClick={() => pick(r)} className="relative block w-full" title={`Add ${r.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.thumbUrl} alt={r.title} loading="lazy" className="w-full" />
              {importing === r.externalId && <span className="absolute inset-0 grid place-items-center bg-white/60"><Loader2 className="size-5 animate-spin text-brand" /></span>}
            </button>
          </div>
        ))}
      </div>
      {loading && <Loader2 className="mx-auto size-5 animate-spin text-muted" />}
      {!loading && hasMore && <button type="button" onClick={() => run(submitted, page + 1, type)} className="w-full rounded-xl py-2 text-sm font-semibold text-brand ring-1 ring-line hover:ring-brand">Load more</button>}
      {!loading && submitted && results.length === 0 && !error && <p className="text-center text-sm text-muted">Nothing found. Try another English word.</p>}
      <p className="text-right text-[11px] text-muted">
        <a href="https://pixabay.com/" target="_blank" rel="noopener noreferrer" className="hover:underline">Pixabay</a>
      </p>
    </div>
  );
}
