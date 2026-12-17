"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, FileImage, FileUp, Image as ImageIcon, Layers3, Loader2, Pencil, Shapes, Square, Type, Upload } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Field, Input, Select } from "@/components/ui/Field";
import { TIERS, TIER_INFO, type Tier } from "@/lib/tiers";
import { closestFormat, targetSize, uploadImportAsset, type ImportReport, type ReportItem } from "@/lib/design/import/common";
import { TaxonomySelects, type TemplateOptions } from "./TemplatesManager";
import { useAdminHref } from "./useAdminHref";

type Kind = "psd" | "svg";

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
  const set = (k: string, val: string) => setV((x) => ({ ...x, [k]: val }));
  const formats = options.formats.filter((f) => !f.video);
  const out = src ? targetSize(src.w, src.h, v.format) : null;
  const fmt = options.formats.find((f) => f.key === v.format);

  async function pick(f: File | undefined) {
    if (!f) return;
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
      const { doc, report } =
        kind === "psd"
          ? await (await import("@/lib/design/import/psd")).importPsd(file, v.format, uploadImportAsset, progress)
          : await (await import("@/lib/design/import/svg")).importSvg(file, v.format, uploadImportAsset, progress);
      setStep({ msg: "Saving the template…", frac: 1 });
      const res = await api<{ template: { id: string } }>("/api/admin/templates", {
        method: "POST",
        json: {
          title: v.title, format: v.format, kind: "STATIC", status: "DRAFT", tier, design: doc, tags: ["imported", kind],
          categoryId: v.categoryId || null, festivalId: v.festivalId || null, industryId: v.industryId || null, languageCode: v.languageCode,
        },
      });
      setStep({ msg: "Making the preview…", frac: 1 });
      const thumb = await makeThumbnail(res.template.id);
      setDone({ id: res.template.id, report, width: doc.width, height: doc.height, thumb });
      toast.success("Imported as a draft");
    } catch (err) {
      toast.error(err instanceof Error ? { message: err.message } : err);
    } finally {
      setBusy(false);
      setStep(null);
    }
  }

  const reset = () => {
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
  return (
    <form onSubmit={run} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => (e.preventDefault(), setDrag(false), pick(e.dataTransfer.files[0]))}
          className={cn("flex w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 py-12 text-center transition", drag ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-brand/50 hover:bg-paper")}
        >
          {file ? <FileImage className="size-10 text-brand" /> : <Upload className="size-10 text-muted" />}
          {file ? (
            <span>
              <span className="block font-bold">{file.name}</span>
              <span className="text-sm text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB · {kind === "psd" ? "Photoshop" : "SVG"}{src ? ` · ${src.w} × ${src.h}px` : ""} · click to change</span>
            </span>
          ) : (
            <span>
              <span className="block font-bold">Drop a .psd or .svg file here</span>
              <span className="text-sm text-muted">or click to choose · the file is read in your browser</span>
            </span>
          )}
        </button>
        <input ref={input} type="file" accept=".psd,.svg,image/svg+xml,image/vnd.adobe.photoshop" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

        <div className="rounded-2xl bg-paper p-4 text-sm leading-relaxed">
          <p className="mb-1.5 font-bold">For the best result</p>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li><b className="text-ink">Photoshop:</b> keep text as text layers (not rasterized), use Google fonts like Poppins or Mukta, and name layers (“Shop name”, “Phone”, “Logo”, “Photo”).</li>
            <li><b className="text-ink">CorelDRAW:</b> File → Export → SVG, with <b className="text-ink">“Export text as text”</b> (not curves) and images embedded.</li>
            <li>Illustrator: File → Save As → SVG, fonts as SVG/convert to outlines <b className="text-ink">off</b>.</li>
          </ul>
        </div>
      </div>

      <div className="space-y-4">
        <Field label="Title" htmlFor="im-title">
          <Input id="im-title" required minLength={2} maxLength={120} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Diwali Sale Poster" />
        </Field>
        <Field
          label="Size"
          htmlFor="im-format"
          hint={out && src ? (out.width === fmt?.width && out.height === fmt?.height ? `Scaled to ${out.width} × ${out.height}px` : `Shape doesn't match this size, so it keeps its own: ${out.width} × ${out.height}px`) : fmt ? `${fmt.width} × ${fmt.height}px` : undefined}
        >
          <Select id="im-format" value={v.format} onChange={(e) => set("format", e.target.value)}>
            {formats.map((f) => <option key={f.key} value={f.key}>{f.name} ({f.width}×{f.height})</option>)}
          </Select>
        </Field>
        <div className="rounded-2xl border border-line p-4">
          <p className="mb-3 text-sm font-semibold">Category, festival, industry & language</p>
          <TaxonomySelects v={v} set={set} options={options} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold">
            Tier
            <Select value={tier} onChange={(e) => setTier(e.target.value as Tier)} className="!w-auto">
              {TIERS.map((x) => <option key={x} value={x}>{TIER_INFO[x].label}</option>)}
            </Select>
          </label>
          <button disabled={!file || busy} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-50">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />} {busy ? "Importing…" : "Import as draft"}
          </button>
        </div>
        {step && (
          <div className="space-y-1.5" aria-live="polite">
            <div className="h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.round(step.frac * 100)}%` }} /></div>
            <p className="truncate text-xs text-muted">{step.msg}</p>
          </div>
        )}
      </div>
    </form>
  );
}
