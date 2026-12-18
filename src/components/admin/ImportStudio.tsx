"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, FileImage, FileUp, Image as ImageIcon, Layers3, Lightbulb, Loader2, Pencil, Shapes, Square, Type, Upload } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Field, Input } from "@/components/ui/Field";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { TIERS, TIER_INFO, type Tier } from "@/lib/tiers";
import { closestFormat, targetSize, uploadImportAsset, type ImportReport, type ReportItem } from "@/lib/design/import/common";
import { TaxonomySelects, type TemplateOptions } from "./TemplatesManager";
import { useAdminHref } from "./useAdminHref";

type Kind = "psd" | "svg";
type BulkRow = { file: File; kind: Kind; title: string; state: "waiting" | "working" | "done" | "failed"; id?: string; error?: string };

const kindOf = (name: string): Kind | null => {
  const ext = name.split(".").pop()?.toLowerCase();
  return ext === "psd" || ext === "svg" ? ext : null;
};
/** "04-republic-day.svg" → "Republic Day" */
const titleFromName = (name: string) =>
  name
    .replace(/\.(psd|svg)$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/^\s*\d+\s+/, "")
    .trim()
    .replace(/\b\p{Ll}/gu, (c) => c.toUpperCase())
    .slice(0, 120) || name.slice(0, 120);

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });

/**
 * Draws the server preview with its pictures put inside (an SVG shown as an image can't load outside files)
 * and saves it as the template's thumbnail. Opening the template in the editor later replaces it with an exact one.
 */
async function makeThumbnail(id: string): Promise<string | null> {
  try {
    let svg = await (await fetch(`/api/templates/${id}/preview?w=720`)).text();
    const urls = [...new Set([...svg.matchAll(/href="(\/uploads\/[^"]+)"/g)].map((m) => m[1]))];
    for (const u of urls) {
      const data = await toDataUrl(await (await fetch(u)).blob());
      svg = svg.split(`"${u}"`).join(`"${data}"`);
    }
    const src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
    const c = document.createElement("canvas");
    c.width = img.naturalWidth || 720;
    c.height = img.naturalHeight || 720;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(src);
    const dataUrl = c.toDataURL("image/jpeg", 0.85);
    await api(`/api/admin/templates/${id}/thumbnail`, { method: "POST", json: { dataUrl } }).catch(() => null);
    return dataUrl;
  } catch {
    return null;
  }
}
type Done = { id: string; report: ImportReport; width: number; height: number; thumb: string | null };

/** Reads the canvas size from a file without parsing all of it (PSD header / SVG viewBox). */
async function peekSize(file: File, kind: Kind): Promise<{ w: number; h: number } | null> {
  try {
    if (kind === "psd") {
      const v = new DataView(await file.slice(0, 26).arrayBuffer());
      if (v.getUint32(0) !== 0x38425053) return null; // "8BPS"
      return { h: v.getUint32(14), w: v.getUint32(18) };
    }
    const head = await file.slice(0, 4096).text();
    const vb = head.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    if (vb) return { w: +vb[1], h: +vb[2] };
    const w = head.match(/<svg[^>]*\swidth\s*=\s*["']([\d.]+)/i), h = head.match(/<svg[^>]*\sheight\s*=\s*["']([\d.]+)/i);
    return w && h ? { w: +w[1], h: +h[1] } : null;
  } catch {
    return null;
  }
}

const KIND_INFO: Record<ReportItem["kind"], { label: string; icon: typeof Type; cls: string }> = {
  text: { label: "Editable text", icon: Type, cls: "bg-emerald-100 text-emerald-800" },
  shape: { label: "Shape", icon: Square, cls: "bg-sky-100 text-sky-800" },
  image: { label: "Picture", icon: ImageIcon, cls: "bg-amber-100 text-amber-800" },
  art: { label: "Vector art", icon: Shapes, cls: "bg-violet-100 text-violet-800" },
  background: { label: "Background", icon: Layers3, cls: "bg-slate-100 text-slate-700" },
  skipped: { label: "Skipped", icon: AlertTriangle, cls: "bg-red-100 text-red-700" },
};

export function ImportStudio({ options }: { options: TemplateOptions }) {
  const toast = useToast();
  const ah = useAdminHref();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<Kind>("psd");
  const [src, setSrc] = useState<{ w: number; h: number } | null>(null);
  const [v, setV] = useState<Record<string, string>>({ title: "", format: "instagram-post", categoryId: "", festivalId: "", industryId: "", languageCode: "en" });
  const [tier, setTier] = useState<Tier>("ESSENTIALS");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<{ msg: string; frac: number } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [drag, setDrag] = useState(false);
  const [bulk, setBulk] = useState<BulkRow[] | null>(null);
  const set = (k: string, val: string) => setV((x) => ({ ...x, [k]: val }));
  const formats = options.formats.filter((f) => !f.video);
  const out = src ? targetSize(src.w, src.h, v.format) : null;
  const fmt = options.formats.find((f) => f.key === v.format);

  async function pickMany(list: FileList | null | undefined) {
    const files = [...(list ?? [])];
    if (files.length <= 1) return pick(files[0]);
    const ok = files.filter((f) => kindOf(f.name));
    if (ok.length < files.length) toast.error({ message: `${files.length - ok.length} file(s) skipped: only .psd and .svg can be imported.` });
    if (ok.length === 0) return;
    if (ok.length === 1) return pick(ok[0]);
    const first = await peekSize(ok[0], kindOf(ok[0].name)!);
    setFile(null);
    setSrc(first);
    setDone(null);
    setBulk(ok.map((f) => ({ file: f, kind: kindOf(f.name)!, title: titleFromName(f.name), state: "waiting" })));
    setV((x) => ({ ...x, format: first ? closestFormat(first.w, first.h) : x.format }));
  }

  /** Reads one file, saves it as a draft template and makes its thumbnail. */
  async function importOne(f: File, k: Kind, title: string, progress: (msg: string, frac?: number) => void) {
    const { doc, report } =
      k === "psd"
        ? await (await import("@/lib/design/import/psd")).importPsd(f, v.format, uploadImportAsset, progress)
        : await (await import("@/lib/design/import/svg")).importSvg(f, v.format, uploadImportAsset, progress);
    progress("Saving the template…", 1);
    const res = await api<{ template: { id: string } }>("/api/admin/templates", {
      method: "POST",
      json: {
        title, format: v.format, kind: "STATIC", status: "DRAFT", tier, design: doc, tags: ["imported", k],
        categoryId: v.categoryId || null, festivalId: v.festivalId || null, industryId: v.industryId || null, languageCode: v.languageCode,
      },
    });
    progress("Making the preview…", 1);
    const thumb = await makeThumbnail(res.template.id);
    return { id: res.template.id, report, width: doc.width, height: doc.height, thumb };
  }

  async function runBulk(e: React.FormEvent) {
    e.preventDefault();
    if (!bulk) return;
    setBusy(true);
    let ok = 0;
    for (let i = 0; i < bulk.length; i++) {
      const row = bulk[i];
      if (row.state === "done") continue;
      const patch = (p: Partial<BulkRow>) => setBulk((rows) => rows && rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
      patch({ state: "working", error: undefined });
      setStep({ msg: `${i + 1} of ${bulk.length}: ${row.title}`, frac: i / bulk.length });
      try {
        const title = row.title.trim().length >= 2 ? row.title.trim() : titleFromName(row.file.name);
        const r = await importOne(row.file, row.kind, title, (msg) => setStep({ msg: `${i + 1} of ${bulk.length}: ${msg}`, frac: i / bulk.length }));
        patch({ state: "done", id: r.id });
        ok++;
      } catch (err) {
        patch({ state: "failed", error: err instanceof Error ? err.message : "Couldn't import this file" });
      }
    }
    setBusy(false);
    setStep(null);
    toast.success(`${ok} imported as drafts`);
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    setBulk(null);
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (ext !== "psd" && ext !== "svg") {
      toast.error({ message: "Choose a .psd (Photoshop) or .svg (CorelDRAW / Illustrator export) file." });
      return;
    }
    const k: Kind = ext;
    const size = await peekSize(f, k);
    setFile(f);
    setKind(k);
    setSrc(size);
    setDone(null);
    setV((x) => ({ ...x, title: x.title || f.name.replace(/\.(psd|svg)$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 120), format: size ? closestFormat(size.w, size.h) : x.format }));
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setStep({ msg: "Starting…", frac: 0 });
    try {
      const progress = (msg: string, frac = 0) => setStep({ msg, frac });
      setDone(await importOne(file, kind, v.title, progress));
      toast.success("Imported as a draft");
    } catch (err) {
      toast.error(err instanceof Error ? { message: err.message } : err);
    } finally {
      setBusy(false);
      setStep(null);
    }
  }

  const reset = () => {
    setBulk(null);
    setFile(null);
    setSrc(null);
    setDone(null);
    setV((x) => ({ ...x, title: "" }));
    if (input.current) input.current.value = "";
  };

  // ---------- result ----------
  if (done) {
    const r = done.report;
    const counts = r.items.reduce<Record<string, number>>((a, it) => ((a[it.kind] = (a[it.kind] ?? 0) + 1), a), {});
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-line bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={done.thumb ?? `/api/templates/${done.id}/preview?w=720`} alt="Imported design preview" className="mx-auto h-auto max-h-[70vh] w-auto max-w-full" style={{ aspectRatio: `${done.width}/${done.height}` }} />
          </div>
          <p className="text-center text-xs text-muted">{done.width} × {done.height}px · saved as a draft</p>
        </div>
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-bold">Imported “{v.title}”</p>
              <p className="text-sm">
                {counts.text ?? 0} editable text · {(counts.image ?? 0) + (counts.art ?? 0)} picture/art · {counts.shape ?? 0} shapes
                {counts.skipped ? ` · ${counts.skipped} skipped` : ""}. Check it in the editor, then publish from Templates.
              </p>
            </div>
          </div>
          {r.warnings.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200">
              <p className="mb-2 flex items-center gap-2 font-bold"><AlertTriangle className="size-4" /> Worth checking</p>
              <ul className="list-disc space-y-1 pl-5">
                {r.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Link href={ah(`/admin/templates/${done.id}/edit`)} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep">
              <Pencil className="size-4" /> Open in editor
            </Link>
            <button onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">
              <FileUp className="size-4" /> Import another
            </button>
            <Link href={ah("/admin/templates?status=DRAFT")} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-muted hover:bg-paper">
              <ArrowLeft className="size-4" /> Back to templates
            </Link>
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <p className="border-b border-line px-4 py-2.5 text-sm font-bold">Layers ({r.items.length})</p>
            <ul className="max-h-[50vh] divide-y divide-line overflow-auto text-sm">
              {r.items.map((it, i) => {
                const k = KIND_INFO[it.kind];
                return (
                  <li key={i} className="flex items-center gap-3 px-4 py-2">
                    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold", k.cls)}><k.icon className="size-3" />{k.label}</span>
                    <span className="min-w-0 flex-1 truncate">{it.name}</span>
                    {it.note && <span className="shrink-0 text-xs text-muted">{it.note}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // ---------- form ----------
  const chosen = !!file || !!bulk;
  const allDone = !!bulk && bulk.every((r) => r.state === "done");
  const sizeHint =
    out && src
      ? out.width === fmt?.width && out.height === fmt?.height
        ? `Your file is ${src.w} × ${src.h}px. It will be scaled to ${out.width} × ${out.height}px.`
        : `Your file's shape doesn't match this size, so it keeps its own shape: ${out.width} × ${out.height}px.`
      : "We pick the closest size from your file automatically. Change it if needed.";
  return (
    <form onSubmit={bulk ? runBulk : run} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* left: the file */}
      <div className="space-y-5">
        <Step n={1} title="Choose your design file" sub="Photoshop (.psd) or SVG from CorelDRAW / Illustrator. Pick several files to import them all at once.">
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => (e.preventDefault(), setDrag(true))}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => (e.preventDefault(), setDrag(false), pickMany(e.dataTransfer.files))}
            className={cn(
              "flex w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-5 py-9 text-center transition",
              drag ? "border-brand bg-brand-soft" : chosen ? "border-brand/40 bg-brand-soft/40 hover:bg-brand-soft" : "border-line bg-paper/60 hover:border-brand/50 hover:bg-paper",
            )}
          >
            <span className={cn("grid size-12 place-items-center rounded-2xl", chosen ? "bg-brand text-white" : "bg-white text-muted shadow-sm")}>
              {chosen ? <FileImage className="size-6" /> : <Upload className="size-6" />}
            </span>
            {bulk ? (
              <span>
                <span className="block text-base font-bold">{bulk.length} files chosen</span>
                <span className="text-sm text-muted">The settings on the right apply to all of them · click to change files</span>
              </span>
            ) : file ? (
              <span className="min-w-0 max-w-full">
                <span className="block truncate text-base font-bold">{file.name}</span>
                <span className="text-sm text-muted">{kind === "psd" ? "Photoshop" : "SVG"} · {(file.size / 1024 / 1024).toFixed(1)} MB{src ? ` · ${src.w} × ${src.h}px` : ""} · click to change</span>
              </span>
            ) : (
              <span>
                <span className="block text-base font-bold">Drag files here, or click to choose</span>
                <span className="text-sm text-muted">.psd or .svg · the file stays on your computer while it's read</span>
              </span>
            )}
          </button>
          <input ref={input} type="file" accept=".psd,.svg,image/svg+xml,image/vnd.adobe.photoshop" multiple className="hidden" onChange={(e) => pickMany(e.target.files)} />

          {bulk && (
            <div className="mt-4 overflow-hidden rounded-xl border border-line">
              <p className="flex items-center justify-between gap-2 border-b border-line bg-paper/60 px-3.5 py-2 text-sm font-bold">
                Template names ({bulk.length})
                <span className="text-xs font-normal text-muted">made from file names · edit if needed</span>
              </p>
              <ul className="max-h-[46vh] divide-y divide-line overflow-auto">
                {bulk.map((r, i) => (
                  <li key={r.file.name + i} className="flex items-center gap-2.5 px-3 py-2">
                    <span className="grid size-6 shrink-0 place-items-center" aria-label={r.state}>
                      {r.state === "working" ? <Loader2 className="size-4 animate-spin text-brand" /> : r.state === "done" ? <CheckCircle2 className="size-4 text-emerald-600" /> : r.state === "failed" ? <AlertTriangle className="size-4 text-red-600" /> : <span className="text-xs font-semibold text-muted">{i + 1}</span>}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Input
                        aria-label={`Title for ${r.file.name}`}
                        value={r.title}
                        maxLength={120}
                        disabled={busy || r.state === "done"}
                        onChange={(e) => setBulk((rows) => rows && rows.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                        className="!h-9 text-sm"
                      />
                      <p className={cn("mt-0.5 truncate text-[11px]", r.error ? "text-red-600" : "text-muted")}>{r.file.name}{r.error ? ` · ${r.error}` : ""}</p>
                    </div>
                    {r.id && (
                      <Link href={ah(`/admin/templates/${r.id}/edit`)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-brand hover:bg-brand-soft">Open</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <details className="group mt-4 rounded-xl bg-paper/70 text-sm">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 font-semibold">
              <Lightbulb className="size-4 text-amber-500" /> How to prepare your file for the best result
              <ChevronDown className="ml-auto size-4 text-muted transition group-open:rotate-180" />
            </summary>
            <ul className="space-y-2 px-3.5 pb-3.5 text-muted">
              <li><b className="text-ink">Photoshop:</b> keep text as text layers (not flattened). Use Google fonts like Poppins or Mukta. Name layers “Shop name”, “Phone”, “Logo”, “Photo” so they become editable.</li>
              <li><b className="text-ink">CorelDRAW:</b> File → Export → SVG. Tick <b className="text-ink">“Export text as text”</b> (not curves) and embed images.</li>
              <li><b className="text-ink">Illustrator:</b> File → Save As → SVG. Turn <b className="text-ink">off</b> “convert fonts to outlines”.</li>
            </ul>
          </details>
        </Step>
      </div>

      {/* right: the settings */}
      <div className="space-y-5">
        <Step n={2} title="Name and size" sub="What the template is called and the size it's made for.">
          <div className="space-y-4">
            {!bulk && (
              <Field label="Template name" htmlFor="im-title" hint="Customers see this name. Example: Diwali Sale Poster">
                <Input id="im-title" required minLength={2} maxLength={120} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Diwali Sale Poster" />
              </Field>
            )}
            <Field label="Size" htmlFor="im-format" hint={sizeHint}>
              <SearchSelect
                id="im-format"
                value={v.format}
                onChange={(x) => set("format", x)}
                options={formats.map((f) => ({ value: f.key, label: f.name, hint: `${f.width} × ${f.height}` }))}
                searchPlaceholder="Search sizes, e.g. story, A4, banner…"
              />
            </Field>
          </div>
        </Step>

        <Step n={3} title="Where it shows on the site" sub="Helps customers find it. Leave “None” if it doesn't fit. Type in a box to search.">
          <TaxonomySelects v={v} set={set} options={options} hints />
        </Step>

        <Step n={4} title="Price tier" sub="How many credits a download costs. Prices are set in Admin → Settings.">
          <div role="radiogroup" aria-label="Tier" className="grid grid-cols-2 gap-2">
            {TIERS.map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={tier === x}
                onClick={() => setTier(x)}
                className={cn("flex items-start gap-2.5 rounded-xl border p-3 text-left transition", tier === x ? "border-brand bg-brand-soft ring-2 ring-brand/30" : "border-line bg-white hover:border-brand/40")}
              >
                <span className={cn("mt-1 size-2.5 shrink-0 rounded-full", TIER_INFO[x].dot)} />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{TIER_INFO[x].label}</span>
                  <span className="block text-xs leading-snug text-muted">{TIER_NOTE[x]}</span>
                </span>
              </button>
            ))}
          </div>
        </Step>

        <div className="rounded-2xl border border-line bg-white p-4 shadow-card">
          {allDone ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-auto flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-4" /> All {bulk!.length} imported as drafts</p>
              <Link href={ah("/admin/templates?status=DRAFT")} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep">
                <ArrowLeft className="size-4" /> See the drafts
              </Link>
              <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">
                <FileUp className="size-4" /> Import more
              </button>
            </div>
          ) : (
            <>
              <button disabled={!chosen || busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-[15px] font-bold text-white hover:bg-brand-deep disabled:opacity-50">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                {busy ? "Importing…" : !chosen ? "Choose a file first" : bulk ? (bulk.some((r) => r.state === "failed") ? "Retry the failed ones" : `Import ${bulk.length} templates`) : "Import template"}
              </button>
              <p className="mt-2 text-center text-xs text-muted">Saved as a <b className="text-ink">draft</b>: customers can't see it until you publish it from Templates.</p>
            </>
          )}
          {step && (
            <div className="mt-3 space-y-1.5" aria-live="polite">
              <div className="h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.round(step.frac * 100)}%` }} /></div>
              <p className="truncate text-xs text-muted">{step.msg}</p>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

const TIER_NOTE: Record<Tier, string> = {
  ESSENTIALS: "Everyday designs · lowest price",
  PREMIUM: "Designer templates",
  EXCLUSIVE: "Hand-made, limited",
  CORPORATE: "Business / brand-grade",
};

function Step({ n, title, sub, children }: { n: number; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{n}</span>
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-7">{title}</h2>
          {sub && <p className="text-sm text-muted">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
