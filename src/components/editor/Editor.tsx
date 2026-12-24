"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Undo2, Redo2, ZoomIn, ZoomOut, Download, Cloud, CloudOff, Loader2, Check, Play, Square, Plus, Copy, Trash2, ChevronLeft, ChevronRight, Maximize2, Crown, SlidersHorizontal, Share2, History,
} from "lucide-react";
import { ShareModal } from "./ShareModal";
import { VersionHistory } from "./VersionHistory";
import type { DesignDoc } from "@/lib/design/types";
import { googleFontsHref } from "@/lib/design/fonts";
import { loadFont } from "@/lib/design/google-fonts";
import { designToSvg } from "@/lib/design/svg";
import { FORMATS } from "@/lib/design/formats";
import { api, ApiError, cn } from "@/lib/client";
import { CreditPill, OutOfCredits } from "@/components/credits/OutOfCredits";
import { LogoMark } from "@/components/layout/Logo";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { Canvas } from "./Canvas";
import { LeftPanel } from "./LeftPanel";
import { Properties } from "./Properties";
import { EditorCtx, type AiStatus, type LeftTab } from "./context";
import type { BrandKit } from "./ops";
import { resizeDoc } from "./ops";
import { unfinishedQrs } from "@/lib/design/qr";
import { captureThumbnail, exportDesign, videoSupported, type ExportFormat, isVideoFormat, mp4Supported } from "./export";
import { docDuration, hasAnimations } from "./render-utils";

export type EditorProps = {
  id: string;
  mode: "design" | "template";
  title: string;
  format: string;
  doc: DesignDoc;
  isPremium: boolean;
  plan: { name: string; maxExportScale: number; pdfExport: boolean; videoExport: boolean; premiumTemplates: boolean };
  backHref: string;
};

type SaveState = "saved" | "saving" | "dirty" | "error";

export function Editor(props: EditorProps) {
  const toast = useToast();
  const router = useRouter();
  const [duplicating, setDuplicating] = useState(false);
  const [title, setTitle] = useState(props.title);
  const [tab, setTab] = useState<LeftTab | null>(() => (typeof window !== "undefined" && window.innerWidth < 768 ? null : "templates"));
  const [propsOpen, setPropsOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<string | null>(null);
  const [kits, setKits] = useState<BrandKit[]>([]);
  const [activeKitId, setActiveKitId] = useState<string | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [save, setSave] = useState<SaveState>("saved");
  const [exportOpen, setExportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [resizeOpen, setResizeOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const loaded = useRef(false);

  // load doc once
  if (!loaded.current) {
    useEditor.getState().load(props.doc, props.id);
    loaded.current = true;
  }

  const reloadKits = useCallback(() => {
    if (props.mode !== "design") return;
    api<{ kits: BrandKit[] }>("/api/brand-kits")
      .then((r) => {
        setKits(r.kits);
        setActiveKitId((cur) => cur ?? r.kits.find((k) => k.isDefault)?.id ?? r.kits[0]?.id ?? null);
      })
      .catch(() => {});
  }, [props.mode]);

  useEffect(() => {
    reloadKits();
    api<AiStatus>("/api/ai/status").then(setAi).catch(() => setAi({ features: { poster: false, captions: false, text: false, backgroundRemoval: false, resize: true, enhance: true }, credits: null }));
    const onResize = () => setResizeOpen(true);
    const onHistory = () => {
      setPropsOpen(false);
      setHistoryOpen(true);
    };
    window.addEventListener("np:resize", onResize);
    window.addEventListener("np:history", onHistory);
    return () => {
      window.removeEventListener("np:resize", onResize);
      window.removeEventListener("np:history", onHistory);
    };
  }, [reloadKits]);

  const activeKit = kits.find((k) => k.id === activeKitId) ?? null;
  const ctx = useMemo(
    () => ({
      id: props.id,
      mode: props.mode,
      title,
      setTitle,
      kits,
      activeKit,
      setActiveKit: setActiveKitId,
      reloadKits,
      brandColors: activeKit?.colors ?? [],
      ai,
      tab,
      openTab: setTab,
      replaceTarget,
      setReplaceTarget,
    }),
    [props.id, props.mode, title, kits, activeKit, reloadKits, ai, tab, replaceTarget],
  );

  /* ---------- autosave ---------- */
  const dirty = useEditor((s) => s.dirty);
  const savedDirty = useRef(0);
  const lastThumb = useRef(0);
  const saving = useRef(false);

  const saveNow = useCallback(async () => {
    const { doc, docId, dirty: d, pending } = useEditor.getState();
    // while a copy is opening, this editor is still on screen but the store already holds the copy: never save that here
    if (saving.current || pending || docId !== props.id) return;
    if (d === savedDirty.current) return;
    saving.current = true;
    setSave("saving");
    try {
      if (props.mode === "design") await api(`/api/designs/${props.id}`, { method: "PATCH", json: { data: doc } });
      else await api(`/api/admin/templates/${props.id}`, { method: "PATCH", json: { design: doc } });
      savedDirty.current = d;
      setSave(useEditor.getState().dirty === d ? "saved" : "dirty");
      if (Date.now() - lastThumb.current > 20_000 && useEditor.getState().docId === props.id) {
        lastThumb.current = Date.now();
        const dataUrl = await captureThumbnail(720);
        if (dataUrl) {
          const url = props.mode === "design" ? `/api/designs/${props.id}/thumbnail` : `/api/admin/templates/${props.id}/thumbnail`;
          api(url, { method: "POST", json: { dataUrl } }).catch(() => {});
        }
      }
    } catch (e) {
      setSave("error");
      toast.error(e);
    } finally {
      saving.current = false;
    }
  }, [props.id, props.mode, toast]);

  useEffect(() => {
    if (dirty === savedDirty.current) return;
    setSave("dirty");
    const t = setTimeout(saveNow, 1200);
    return () => clearTimeout(t);
  }, [dirty, saveNow]);

  // Leaving or hiding the page: save straight away instead of showing the browser's "Leave site?" box.
  useEffect(() => {
    const flush = () => {
      const { doc, docId, dirty: d, pending } = useEditor.getState();
      if (pending || docId !== props.id || d === savedDirty.current) return;
      const url = props.mode === "design" ? `/api/designs/${props.id}` : `/api/admin/templates/${props.id}`;
      const body = JSON.stringify(props.mode === "design" ? { data: doc } : { design: doc });
      // keepalive lets the save finish after the tab closes (browsers allow up to 64 KB)
      if (body.length < 60_000) {
        savedDirty.current = d;
        fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
      } else void saveNow();
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, [props.id, props.mode, saveNow]);

  const renameTitle = async (t: string) => {
    const clean = t.trim().slice(0, 120);
    if (!clean || clean === props.title) return;
    setTitle(clean);
    try {
      if (props.mode === "design") await api(`/api/designs/${props.id}`, { method: "PATCH", json: { title: clean } });
      else await api(`/api/admin/templates/${props.id}`, { method: "PATCH", json: { title: clean } });
    } catch (e) {
      toast.error(e);
    }
  };

  const duplicateDesign = async () => {
    if (props.mode !== "design" || duplicating) return;
    setDuplicating(true);
    try {
      await saveNow();
      const r = await api<{ design: { id: string } }>("/api/designs", {
        method: "POST",
        json: { title: `${title} copy`.slice(0, 120), format: props.format, data: useEditor.getState().doc },
      });
      toast.success("Design duplicated");
      router.push(`/editor/${r.design.id}`);
    } catch (e) {
      toast.error(e);
      setDuplicating(false);
    }
  };

  /** Brings an old version back. The server keeps the current design as a version first; Undo works too. */
  const restoreVersion = async (versionId: string) => {
    try {
      await saveNow();
      if (saving.current || useEditor.getState().dirty !== savedDirty.current) throw new Error("Your latest changes are still being saved. Try again in a moment.");
      const r = await api<{ data: DesignDoc }>(`/api/designs/${props.id}/versions`, { method: "POST", json: { versionId } });
      const st = useEditor.getState();
      st.setPage(0);
      st.commitDoc(() => r.data);
      lastThumb.current = 0; // refresh the picture shown in My designs with the next save
      toast.success("Version restored");
      return true;
    } catch (e) {
      toast.error(e);
      return false;
    }
  };

  useShortcuts(saveNow);

  // fonts from the full Google library are loaded only when the design uses them
  const usedFonts = useEditor((s) => [...new Set(s.doc.pages.flatMap((p) => p.elements.flatMap((e) => (e.type === "text" ? [e.fontFamily] : []))))].sort().join("|"));
  useEffect(() => {
    for (const f of usedFonts.split("|")) if (f) void loadFont(f);
  }, [usedFonts]);

  return (
    <EditorCtx.Provider value={ctx}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={googleFontsHref()} />
      <div className="flex h-dvh select-none flex-col overflow-hidden bg-paper text-ink [&_input]:select-text [&_textarea]:select-text">
        <TopBar backHref={props.backHref} title={title} onRename={renameTitle} save={save} onSave={saveNow} onExport={() => setExportOpen(true)} onShare={props.mode === "design" ? () => setShareOpen(true) : undefined} onResize={() => setResizeOpen(true)} onDuplicate={props.mode === "design" ? duplicateDesign : undefined} duplicating={duplicating} onHistory={props.mode === "design" ? () => setHistoryOpen(true) : undefined} mode={props.mode} isPremium={props.isPremium} />
        <div className="flex min-h-0 flex-1">
          <LeftPanel />
          <main className="relative flex min-w-0 flex-1 flex-col pb-[60px] md:pb-0">
            <div className="relative min-h-0 flex-1">
              <Canvas />
            </div>
            <PagesBar />
            <EditFab onOpen={() => setPropsOpen(true)} />
          </main>
          <Properties open={propsOpen} onClose={() => setPropsOpen(false)} />
        </div>
      </div>
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} designId={props.id} mode={props.mode} title={title} beforeExport={saveNow} />
      {props.mode === "design" && <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} designId={props.id} title={title} beforeShare={saveNow} onDownload={() => { setShareOpen(false); setExportOpen(true); }} />}
      {props.mode === "design" && <VersionHistory open={historyOpen} onClose={() => setHistoryOpen(false)} designId={props.id} onRestore={restoreVersion} />}
      <ResizeModal saveFirst={saveNow} open={resizeOpen} onClose={() => setResizeOpen(false)} mode={props.mode} title={title} format={props.format} />
    </EditorCtx.Provider>
  );
}

/* ---------------- top bar ---------------- */

function TopBar({ backHref, title, onRename, save, onSave, onExport, onShare, onResize, onDuplicate, duplicating, onHistory, mode, isPremium }: { backHref: string; title: string; onRename: (t: string) => void; save: SaveState; onSave: () => void; onExport: () => void; onShare?: () => void; onResize: () => void; onDuplicate?: () => void; duplicating?: boolean; onHistory?: () => void; mode: "design" | "template"; isPremium: boolean }) {
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const zoom = useEditor((s) => s.zoom);
  const fitZoom = useEditor((s) => s.fitZoom);
  const playTime = useEditor((s) => s.playTime);
  const doc = useEditor((s) => s.doc);
  const st = useEditor.getState;
  const animated = hasAnimations(doc);
  const raf = useRef(0);

  const togglePlay = () => {
    if (playTime != null) {
      cancelAnimationFrame(raf.current);
      st().setPlayTime(null);
      return;
    }
    st().select([]);
    const dur = docDuration(st().doc);
    const t0 = performance.now();
    const tick = () => {
      const t = performance.now() - t0;
      if (t >= dur) return st().setPlayTime(null);
      st().setPlayTime(t);
      raf.current = requestAnimationFrame(tick);
    };
    tick();
  };

  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-white px-2 sm:gap-2 sm:px-3">
      <Link href={backHref} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-ink/70 hover:bg-ink/5 hover:text-ink" aria-label="Back">
        <ArrowLeft className="size-4" />
        <LogoMark className="size-6" />
      </Link>
      <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
      <button type="button" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo} onClick={() => st().undo()} className="grid size-9 place-items-center rounded-lg hover:bg-ink/5 disabled:opacity-30"><Undo2 className="size-4" /></button>
      <button type="button" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!canRedo} onClick={() => st().redo()} className="grid size-9 place-items-center rounded-lg hover:bg-ink/5 disabled:opacity-30"><Redo2 className="size-4" /></button>
      <button type="button" onClick={onResize} className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-ink/5 md:flex"><Maximize2 className="size-4" /> Resize</button>
      {onDuplicate && (
        <button type="button" onClick={onDuplicate} disabled={duplicating} title="Duplicate this design" className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-ink/5 disabled:opacity-50 md:flex">
          {duplicating ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />} Duplicate
        </button>
      )}
      {onHistory && (
        <button type="button" onClick={onHistory} title="Version history" aria-label="Version history" className="hidden size-9 place-items-center rounded-lg hover:bg-ink/5 md:grid"><History className="size-4" /></button>
      )}
      <span className="ml-1 hidden text-xs tabular-nums text-muted lg:inline">{doc.width} × {doc.height}</span>

      <div className="mx-auto flex min-w-0 items-center gap-2">
        {mode === "template" && <span className="rounded-full bg-sun px-2 py-0.5 text-[10px] font-bold uppercase">Template</span>}
        {isPremium && <Crown className="size-4 text-amber-500" aria-label="Premium template" />}
        <input
          key={title}
          aria-label="Design title"
          defaultValue={title}
          onBlur={(e) => onRename(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="w-[min(30vw,320px)] min-w-0 shrink truncate rounded-lg bg-transparent px-2 py-1 text-center text-sm font-semibold outline-none hover:bg-ink/5 focus:bg-ink/5"
        />
        <button type="button" onClick={onSave} title={save === "error" ? "Save failed — click to retry" : "Save (Ctrl+S)"} className="flex shrink-0 items-center gap-1 text-xs text-muted" aria-live="polite">
          {save === "saving" ? <Loader2 className="size-3.5 animate-spin" /> : save === "saved" ? <Check className="size-3.5 text-emerald-600" /> : save === "error" ? <CloudOff className="size-3.5 text-coral" /> : <Cloud className="size-3.5" />}
          <span className="hidden sm:inline">{save === "saving" ? "Saving…" : save === "saved" ? "Saved" : save === "error" ? "Retry" : "Unsaved"}</span>
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button type="button" aria-label="Zoom out" onClick={() => st().setZoom(zoom / 1.2)} className="hidden size-8 place-items-center rounded-lg hover:bg-ink/5 sm:grid"><ZoomOut className="size-4" /></button>
        <button type="button" onClick={() => st().setZoom(fitZoom)} className="w-14 rounded-lg py-1 text-xs font-semibold tabular-nums hover:bg-ink/5" title="Fit (Ctrl+0)">{Math.round(zoom * 100)}%</button>
        <button type="button" aria-label="Zoom in" onClick={() => st().setZoom(zoom * 1.2)} className="hidden size-8 place-items-center rounded-lg hover:bg-ink/5 sm:grid"><ZoomIn className="size-4" /></button>
        {animated && (
          <button type="button" onClick={togglePlay} className="ml-1 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-ink/5">
            {playTime != null ? <Square className="size-4" /> : <Play className="size-4" />} <span className="hidden md:inline">{playTime != null ? "Stop" : "Play"}</span>
          </button>
        )}
        {onShare && (
          <button type="button" onClick={onShare} aria-label="Share" className="ml-1 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-line transition hover:bg-ink/5">
            <Share2 className="size-4" /> <span className="hidden md:inline">Share</span>
          </button>
        )}
        <Button size="sm" onClick={onExport} className="ml-1">
          <Download className="size-4" /> <span className="hidden sm:inline">Download</span>
        </Button>
      </div>
    </header>
  );
}

/** Opens the properties drawer on screens where it is hidden (< 1024px). */
function EditFab({ onOpen }: { onOpen: () => void }) {
  const selected = useEditor((s) => s.selected);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="absolute bottom-[108px] right-3 z-20 flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-xl md:bottom-[104px] lg:hidden"
    >
      <SlidersHorizontal className="size-4" /> {selected.length ? "Edit" : "Page"}
    </button>
  );
}

/* ---------------- pages ---------------- */

function PagesBar() {
  const toast = useToast();
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const st = useEditor.getState;
  const thumbs = useMemo(() => doc.pages.map((_, i) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(designToSvg(doc, { page: i, maxWidth: 120 }))}`), [doc]);
  return (
    <div className="flex h-[76px] shrink-0 items-center gap-2 overflow-x-auto border-t border-line bg-white px-3 md:h-[92px]" aria-label="Pages">
      {doc.pages.map((p, i) => (
        <div key={p.id} className="group relative shrink-0">
          <button type="button" onClick={() => st().setPage(i)} className={cn("block overflow-hidden rounded-lg ring-2 transition", i === pageIndex ? "ring-brand" : "ring-transparent hover:ring-line")} aria-label={`Page ${i + 1}`} aria-current={i === pageIndex}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbs[i]} alt="" className="h-[60px] w-auto bg-white" style={{ aspectRatio: `${doc.width}/${doc.height}` }} />
          </button>
          <span className="absolute bottom-1 left-1 rounded bg-night/70 px-1 text-[10px] font-semibold text-white">{i + 1}</span>
          {i === pageIndex && (
            <div className="absolute -top-1 right-0 flex gap-0.5 opacity-0 transition group-hover:opacity-100">
              {i > 0 && <button type="button" aria-label="Move page left" onClick={() => st().movePage(i, i - 1)} className="grid size-5 place-items-center rounded bg-white shadow"><ChevronLeft className="size-3" /></button>}
              {i < doc.pages.length - 1 && <button type="button" aria-label="Move page right" onClick={() => st().movePage(i, i + 1)} className="grid size-5 place-items-center rounded bg-white shadow"><ChevronRight className="size-3" /></button>}
              <button type="button" aria-label="Duplicate page" onClick={() => st().addPage(true)} className="grid size-5 place-items-center rounded bg-white shadow"><Copy className="size-3" /></button>
              {doc.pages.length > 1 && <button type="button" aria-label="Delete page" onClick={() => {
                    st().removePage(i);
                    toast.undo(`Page ${i + 1} deleted`, () => st().undo());
                  }} className="grid size-5 place-items-center rounded bg-white text-coral shadow"><Trash2 className="size-3" /></button>}
            </div>
          )}
        </div>
      ))}
      <button type="button" onClick={() => st().addPage(false)} className="grid h-[60px] w-12 shrink-0 place-items-center rounded-lg border-2 border-dashed border-line text-muted hover:border-brand hover:text-brand" aria-label="Add page">
        <Plus className="size-5" />
      </button>
    </div>
  );
}

/* ---------------- export ---------------- */

type Quote = { cost: number; label: string; free: boolean; enough: boolean; wallet: { total: number; planCredits: number; credits: number } };

function ExportModal({ open, onClose, designId, mode, title, beforeExport }: { open: boolean; onClose: () => void; designId: string; mode: "design" | "template"; title: string; beforeExport: () => Promise<void> }) {
  const doc = useEditor((s) => s.doc);
  const toast = useToast();
  const animated = hasAnimations(doc);
  const [format, setFormat] = useState<ExportFormat>("PNG");
  const [scale, setScale] = useState(1);
  const [transparent, setTransparent] = useState(false);
  const [pages, setPages] = useState<"current" | "all">("all");
  const [progress, setProgress] = useState<number | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [short, setShort] = useState<{ need: number; have: number } | null>(null);
  /** files just downloaded, offered for sharing on phones (WhatsApp, Status, Instagram…) */
  const [saved, setSaved] = useState<File[] | null>(null);
  const charged = mode === "design"; // admins editing a template download for free
  // MP4 where the browser can encode H.264, otherwise the older WebM recorder
  const [mp4, setMp4] = useState<boolean | null>(null);
  useEffect(() => {
    if (open && mp4 === null) mp4Supported().then(setMp4);
  }, [open, mp4]);
  const videoFormat: ExportFormat = mp4 === false ? "WEBM" : "MP4";
  const isVideo = isVideoFormat(format);
  const badQrs = unfinishedQrs(doc.pages.flatMap((p) => p.elements) as never);

  // ask the server what this download costs (it knows about premium templates and free re-downloads)
  useEffect(() => {
    if (!open || !charged) return;
    let live = true;
    setQuote(null);
    api<Quote>("/api/downloads", { method: "POST", json: { designId, format, scale: isVideo ? 1 : scale, transparent: format === "PNG" && transparent, dryRun: true } })
      .then((q) => live && setQuote(q))
      .catch(() => live && setQuote(null));
    return () => {
      live = false;
    };
  }, [open, charged, designId, format, scale, transparent, progress, isVideo]);
  useEffect(() => {
    if (!open) {
      setShort(null);
      setSaved(null);
    }
  }, [open]);

  const formats: { id: ExportFormat; label: string; note: string }[] = [
    { id: "PNG", label: "PNG", note: "Best quality, sharp text" },
    { id: "JPG", label: "JPG", note: "Smaller file, great for WhatsApp" },
    { id: "PDF", label: "PDF", note: "Print & multi-page" },
    videoFormat === "MP4"
      ? { id: "MP4", label: "Video (MP4)", note: animated ? "Plays on WhatsApp, Instagram & phones" : "Add animations first" }
      : { id: "WEBM", label: "Video (WebM)", note: animated ? "Animated video of page 1" : "Add animations first" },
  ];

  const run = async () => {
    if (charged && quote && !quote.enough) return setShort({ need: quote.cost, have: quote.wallet.total });
    setProgress(0);
    try {
      await beforeExport();
      if (charged) await api("/api/downloads", { method: "POST", json: { designId, format, scale: isVideo ? 1 : scale, transparent: format === "PNG" && transparent } });
      const files = await exportDesign({ title, format, scale, pages, transparent: format === "PNG" && transparent, onProgress: setProgress });
      toast.success(charged && quote && quote.cost > 0 ? `Download ready · ${quote.cost} credit${quote.cost === 1 ? "" : "s"} used` : "Download ready");
      const canShare = files.length > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files });
      if (canShare) setSaved(files);
      else onClose();
    } catch (e) {
      if (e instanceof ApiError && e.code === "NO_CREDITS") setShort({ need: quote?.cost ?? 1, have: quote?.wallet.total ?? 0 });
      else toast.error(e);
    } finally {
      setProgress(null);
    }
  };

  return (
    <Modal open={open} onClose={() => progress == null && onClose()} title={saved ? "Downloaded" : short ? "Out of credits" : "Download"}>
      {saved ? (
        <div className="space-y-3 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#E3F7EC] text-[#0F7B5C]"><Check className="size-6" /></span>
          <p className="text-sm text-muted">Saved to your phone. Send it now:</p>
          <button
            type="button"
            onClick={() => navigator.share({ files: saved, title }).catch(() => undefined)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3 font-semibold text-white transition hover:brightness-105"
          >
            <Share2 className="size-4" /> Share to WhatsApp & more
          </button>
          <button type="button" onClick={onClose} className="w-full py-1 text-sm font-semibold text-muted hover:text-ink">Done</button>
        </div>
      ) : short ? (
        <div className="space-y-3">
          <OutOfCredits need={short.need} have={short.have} />
          <button type="button" onClick={() => setShort(null)} className="w-full text-center text-sm font-semibold text-muted hover:text-ink">Back to download options</button>
        </div>
      ) : (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2">
          {formats.map((f) => (
            <button
              key={f.id}
              type="button"
              disabled={(f.id === "WEBM" && (!animated || !videoSupported())) || (f.id === "MP4" && (!animated || mp4 === null))}
              onClick={() => setFormat(f.id)}
              className={cn("rounded-2xl p-3 text-left ring-1 transition disabled:opacity-40", format === f.id ? "bg-brand/5 ring-2 ring-brand" : "ring-line hover:ring-ink/30")}
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold">{f.label}</span>
              <span className="text-xs text-muted">{f.note}</span>
            </button>
          ))}
        </div>
        {format === "PNG" && (
          <label className="flex items-center justify-between gap-3 rounded-2xl p-3 text-sm ring-1 ring-line">
            <span>
              <span className="block font-semibold">Transparent background</span>
              <span className="block text-xs text-muted">Removes the page background, for logos and stickers</span>
            </span>
            <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="size-5 accent-[#7955E9]" />
          </label>
        )}
        {!isVideo && (
          <div>
            <p className="mb-2 text-sm font-medium">Size</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((s) => (
                <button key={s} type="button" onClick={() => setScale(s)} className={cn("flex-1 rounded-xl py-2 text-sm ring-1", scale === s ? "bg-brand/5 font-semibold ring-2 ring-brand" : "ring-line")}>
                  {s}×{s >= 2 && <span className="ml-1 rounded bg-sun-soft px-1 text-[9px] font-bold text-[#8A5A00]">HD</span>}
                  <span className="block text-[10px] text-muted">{doc.width * s}×{doc.height * s}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {doc.pages.length > 1 && !isVideo && (
          <div className="flex gap-2 text-sm">
            {(["all", "current"] as const).map((p) => (
              <label key={p} className="flex items-center gap-1.5">
                <input type="radio" name="pages" checked={pages === p} onChange={() => setPages(p)} className="accent-[#7955E9]" /> {p === "all" ? `All ${doc.pages.length} pages` : "Current page"}
              </label>
            ))}
          </div>
        )}
        {badQrs > 0 && (
          <p className="rounded-2xl bg-sun-soft px-4 py-3 text-sm font-medium text-[#7A5B00]">
            {badQrs === 1 ? "A QR code in this design isn't" : `${badQrs} QR codes in this design aren't`} filled in yet, so {badQrs === 1 ? "it" : "they"} won&apos;t open anything useful. Select it and add the details first.
          </p>
        )}
        {charged && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3 text-sm">
            {quote ? (
              <>
                <span>
                  <span className="block font-semibold">{quote.free ? "Free re-download" : `${quote.cost} credit${quote.cost === 1 ? "" : "s"}`}</span>
                  <span className="block text-xs text-muted">{quote.free ? "You downloaded this recently" : quote.label}</span>
                </span>
                <CreditPill total={quote.wallet.total} />
              </>
            ) : (
              <span className="text-muted">Checking credits…</span>
            )}
          </div>
        )}
        {progress != null && (
          <div className="h-2 overflow-hidden rounded-full bg-ink/10">
            <div className="h-full bg-brand transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
        <Button className="w-full" onClick={run} loading={progress != null} disabled={charged && !quote}>
          <Download className="size-4" /> {charged && quote && !quote.enough ? "Get more credits" : `Download ${isVideo ? "video" : format}`}
        </Button>
        {format === "MP4" && <p className="text-xs text-muted">Makes a {Math.round(docDuration(doc) / 1000)}-second MP4 of page 1. Keep this tab open until it finishes.</p>}
        {format === "WEBM" && <p className="text-xs text-muted">The video records in real time ({Math.round(docDuration(doc) / 1000)}s). Keep this tab open until it finishes.</p>}
      </div>
      )}
    </Modal>
  );
}

/* ---------------- magic resize ---------------- */

function ResizeModal({ open, onClose, mode, title, format, saveFirst }: { saveFirst: () => Promise<void>; open: boolean; onClose: () => void; mode: "design" | "template"; title: string; format: string }) {
  const doc = useEditor((s) => s.doc);
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [custom, setCustom] = useState({ w: doc.width, h: doc.height });

  const go = async (w: number, h: number, key: string, name: string, asCopy: boolean) => {
    const next = resizeDoc(useEditor.getState().doc, w, h);
    if (!asCopy) {
      useEditor.getState().commitDoc(() => next);
      onClose();
      return;
    }
    setBusy(key);
    try {
      await saveFirst(); // the original keeps its latest changes
      const r = await api<{ design: { id: string } }>("/api/designs", { method: "POST", json: { title: `${title} — ${name}`.slice(0, 120), format: key, data: next } });
      onClose();
      router.push(`/editor/${r.design.id}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Magic resize" width="max-w-2xl">
      <p className="mb-4 text-sm text-muted">Pick a size. Everything is re-arranged to fit{mode === "design" ? " — open it as a new copy, or resize this design" : ""}.</p>
      <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
        {FORMATS.filter((f) => f.key !== format).map((f) => (
          <div key={f.key} className="rounded-2xl p-3 ring-1 ring-line">
            <p className="text-sm font-semibold">{f.name}</p>
            <p className="text-xs text-muted">{f.width} × {f.height}</p>
            <div className="mt-2 flex gap-1.5">
              {mode === "design" && (
                <button type="button" disabled={!!busy} onClick={() => go(f.width, f.height, f.key, f.name, true)} className="flex-1 rounded-lg bg-brand py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                  {busy === f.key ? <Loader2 className="mx-auto size-3.5 animate-spin" /> : "New copy"}
                </button>
              )}
              <button type="button" disabled={!!busy} onClick={() => go(f.width, f.height, f.key, f.name, false)} className="flex-1 rounded-lg py-1.5 text-xs font-semibold ring-1 ring-line hover:ring-brand">Resize this</button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
        <label className="text-xs">Width<input type="number" min={16} max={8000} value={custom.w} onChange={(e) => setCustom({ ...custom, w: Number(e.target.value) })} className="mt-1 block w-24 rounded-lg border border-line px-2 py-1.5 text-sm" /></label>
        <label className="text-xs">Height<input type="number" min={16} max={8000} value={custom.h} onChange={(e) => setCustom({ ...custom, h: Number(e.target.value) })} className="mt-1 block w-24 rounded-lg border border-line px-2 py-1.5 text-sm" /></label>
        <Button size="sm" variant="outline" disabled={custom.w < 16 || custom.h < 16 || custom.w > 8000 || custom.h > 8000} onClick={() => go(Math.round(custom.w), Math.round(custom.h), "custom", "Custom", mode === "design")}>
          {mode === "design" ? "Custom size copy" : "Apply custom size"}
        </Button>
      </div>
    </Modal>
  );
}

/* ---------------- keyboard ---------------- */

function useShortcuts(save: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], dialog[open]")) return;
      const s = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        return e.shiftKey ? s.redo() : s.undo();
      }
      if (mod && k === "y") return e.preventDefault(), s.redo();
      if (mod && k === "s") return e.preventDefault(), save();
      if (mod && k === "c") return s.copy();
      if (mod && k === "x") return s.copy(), s.removeSelected();
      if (mod && k === "v") return e.preventDefault(), s.paste();
      if (mod && k === "d") return e.preventDefault(), s.duplicateSelected();
      if (mod && k === "a") {
        e.preventDefault();
        return s.select(s.doc.pages[s.pageIndex].elements.filter((el) => !el.hidden).map((el) => el.id));
      }
      if (mod && k === "g") return e.preventDefault(), e.shiftKey ? s.ungroup() : s.group();
      if (mod && e.key === "]") return e.preventDefault(), s.reorder(e.shiftKey ? "front" : "forward");
      if (mod && e.key === "[") return e.preventDefault(), s.reorder(e.shiftKey ? "back" : "backward");
      if (mod && (e.key === "=" || e.key === "+")) return e.preventDefault(), s.setZoom(s.zoom * 1.2);
      if (mod && e.key === "-") return e.preventDefault(), s.setZoom(s.zoom / 1.2);
      if (mod && e.key === "0") return e.preventDefault(), s.setZoom(s.fitZoom);
      if (e.key === "Delete" || e.key === "Backspace") return e.preventDefault(), s.removeSelected();
      if (e.key === "Escape") return s.select([]);
      if (e.key === "Enter" && s.selected.length === 1) {
        const el = s.doc.pages[s.pageIndex].elements.find((x) => x.id === s.selected[0]);
        if (el?.type === "text" && !el.locked) return e.preventDefault(), s.setEditingText(el.id);
      }
      const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
      if (arrows[k] && s.selected.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const [dx, dy] = arrows[k];
        s.updateElements(s.selected, (el) => (el.locked ? {} : { x: el.x + dx * step, y: el.y + dy * step }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);
}
