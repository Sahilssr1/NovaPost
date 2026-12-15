"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutTemplate, Type, Shapes, Upload, Image as ImageIcon, PaintBucket, BadgeCheck, Layers, Sparkles, X, Search, Loader2, Eye, EyeOff, Lock, Unlock,
  Square, Circle, Triangle, Star, Hexagon, Minus, ArrowRight, CircleDot, RectangleHorizontal, ChevronUp, ChevronDown, Crown,
} from "lucide-react";
import type { DesignDoc, DesignElement, ShapeElement } from "@/lib/design/types";
import { MOTIFS, MOTIF_KEYS } from "@/lib/design/motifs";
import { PALETTES } from "@/lib/design/generator";
import { api, cn } from "@/lib/client";
import { thumbSrc } from "@/lib/thumbs";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { useEditorCtx, type LeftTab } from "./context";
import { iconEl, motifEls, shapeEl, textEl, resizeDoc } from "./ops";
import { fillToCss, iconUrl } from "./render-utils";
import { UploadsPanel, PhotosPanel } from "./AssetPanels";
import { BrandPanel } from "./BrandPanel";
import { AIPanel } from "./AIPanel";
import { AddQrBlock } from "./QrPanel";

const TABS: { id: LeftTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "text", label: "Text", icon: Type },
  { id: "elements", label: "Elements", icon: Shapes },
  { id: "uploads", label: "Uploads", icon: Upload },
  { id: "photos", label: "Photos", icon: ImageIcon },
  { id: "background", label: "Background", icon: PaintBucket },
  { id: "brand", label: "Brand", icon: BadgeCheck },
  { id: "layers", label: "Layers", icon: Layers },
  { id: "ai", label: "AI", icon: Sparkles },
];

export function LeftPanel() {
  const { tab, openTab } = useEditorCtx();
  return (
    <div className="flex shrink-0">
      <nav className="fixed inset-x-0 bottom-0 z-40 flex gap-0.5 overflow-x-auto border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] md:static md:w-[72px] md:flex-col md:items-stretch md:overflow-y-auto md:border-r md:border-t-0 md:px-0 md:py-2" aria-label="Editor tools">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => openTab(tab === t.id ? null : t.id)}
            aria-pressed={tab === t.id}
            className={cn("flex min-w-[60px] shrink-0 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium transition md:mx-1.5 md:min-w-0", tab === t.id ? "bg-brand/10 text-brand" : "text-ink/70 hover:bg-ink/5 hover:text-ink")}
          >
            <t.icon className="size-5" />
            {t.label}
          </button>
        ))}
      </nav>
      {tab && (
        <div className="fixed inset-x-0 bottom-[60px] z-30 flex h-[55dvh] flex-col rounded-t-3xl border-t border-line bg-white shadow-[0_-20px_50px_-20px_rgba(0,0,0,0.25)] md:static md:h-auto md:w-[300px] md:rounded-none md:border-r md:border-t-0 md:shadow-none">
          <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
            <h2 className="font-display text-base font-bold">{TABS.find((t) => t.id === tab)?.label}</h2>
            <button type="button" onClick={() => openTab(null)} className="rounded-full p-1 text-muted hover:bg-ink/5" aria-label="Close panel">
              <X className="size-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
            {tab === "templates" && <TemplatesPanel />}
            {tab === "text" && <TextPanel />}
            {tab === "elements" && <ElementsPanel />}
            {tab === "uploads" && <UploadsPanel />}
            {tab === "photos" && <PhotosPanel />}
            {tab === "background" && <BackgroundPanel />}
            {tab === "brand" && <BrandPanel />}
            {tab === "layers" && <LayersPanel />}
            {tab === "ai" && <AIPanel />}
          </div>
        </div>
      )}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, onSubmit }: { value: string; onChange: (v: string) => void; placeholder: string; onSubmit?: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className="relative"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-line bg-paper py-2 pl-9 pr-3 text-sm outline-none focus:border-brand focus:bg-white" />
    </form>
  );
}

const add = (els: DesignElement[]) => useEditor.getState().addElements(els);
const docNow = () => useEditor.getState().doc;

/* ---------------- templates ---------------- */

type TplCard = { id: string; title: string; width: number; height: number; isPremium: boolean; thumbnailUrl: string | null; updatedAt: string; format: string };

function TemplatesPanel() {
  const doc = useEditor((s) => s.doc);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<TplCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [sameSize, setSameSize] = useState(true);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ pageSize: "40", sort: "popular" });
      if (q.trim()) p.set("q", q.trim());
      const r = await api<{ items: TplCard[] }>(`/api/templates?${p}`);
      const ratio = doc.width / doc.height;
      setItems(sameSize ? r.items.filter((t) => Math.abs(t.width / t.height - ratio) < 0.02) : r.items);
    } catch (e) {
      toast.error(e);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, sameSize, doc.width, doc.height]);

  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const apply = async (t: TplCard) => {
    const st = useEditor.getState();
    const hasContent = st.doc.pages[st.pageIndex].elements.length > 0;
    if (hasContent && !confirm("Replace this page with the template? You can undo with Ctrl+Z.")) return;
    try {
      const r = await api<{ template: { design: DesignDoc } }>(`/api/templates/${t.id}`);
      let tdoc = r.template.design;
      if (tdoc.width !== st.doc.width || tdoc.height !== st.doc.height) tdoc = resizeDoc(tdoc, st.doc.width, st.doc.height);
      const page = tdoc.pages[0];
      st.commitDoc((d) => ({ ...d, durationMs: d.durationMs ?? tdoc.durationMs, pages: d.pages.map((p, i) => (i === st.pageIndex ? { ...page, id: p.id } : p)) }));
      st.select([]);
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="space-y-3">
      <SearchBox value={q} onChange={setQ} placeholder="Search templates" />
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={sameSize} onChange={(e) => setSameSize(e.target.checked)} className="accent-[#7955E9]" /> Only this size ({doc.width}×{doc.height})
      </label>
      {loading && <Loader2 className="mx-auto size-5 animate-spin text-muted" />}
      <div className="columns-2 gap-2">
        {items.map((t) => (
          <button key={t.id} type="button" onClick={() => apply(t)} className="group relative mb-2 block w-full overflow-hidden rounded-xl bg-paper ring-1 ring-line transition hover:ring-brand" title={t.title}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbSrc(t)} alt={t.title} loading="lazy" className="w-full" style={{ aspectRatio: `${t.width}/${t.height}` }} />
            {t.isPremium && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-sun text-ink"><Crown className="size-3" /></span>}
          </button>
        ))}
      </div>
      {!loading && items.length === 0 && <p className="text-center text-sm text-muted">No templates found{sameSize ? " for this size. Untick “Only this size” to see more." : "."}</p>}
    </div>
  );
}

/* ---------------- text ---------------- */

const COMBOS: { label: string; heading: string; sub: string; hw: number; color: string }[] = [
  { label: "Grand Sale", heading: "Bebas Neue", sub: "Poppins", hw: 400, color: "#FF6B4A" },
  { label: "Elegant Wishes", heading: "Great Vibes", sub: "Cormorant Garamond", hw: 400, color: "#7955E9" },
  { label: "शुभ दीपावली", heading: "Yatra One", sub: "Mukta", hw: 400, color: "#B45309" },
  { label: "Bold Launch", heading: "Archivo Black", sub: "Inter", hw: 400, color: "#101828" },
  { label: "Royal Invite", heading: "Cinzel", sub: "Playfair Display", hw: 700, color: "#7B2CBF" },
  { label: "नया ऑफ़र", heading: "Rozha One", sub: "Hind", hw: 400, color: "#E63946" },
];

function TextPanel() {
  const doc = useEditor((s) => s.doc);
  const base = Math.min(doc.width, doc.height);
  const addCombo = (c: (typeof COMBOS)[number]) => {
    const h = textEl(doc, "heading", { text: c.label, fontFamily: c.heading, fontWeight: c.hw, fill: { type: "solid", color: c.color }, fontSize: base * 0.1, height: base * 0.14 });
    const s = textEl(doc, "body", { text: /[ऀ-ॿ]/.test(c.label) ? "आज ही संपर्क करें" : "Add your message here", fontFamily: c.sub, y: h.y + h.height + base * 0.01, height: base * 0.06, fontSize: base * 0.035 });
    const g = crypto.randomUUID().slice(0, 8);
    add([{ ...h, groupId: g }, { ...s, groupId: g }]);
  };
  return (
    <div className="space-y-2.5">
      <button type="button" onClick={() => add([textEl(doc, "heading")])} className="w-full rounded-xl bg-paper px-4 py-3 text-left font-display text-2xl font-extrabold ring-1 ring-line hover:ring-brand">Add a heading</button>
      <button type="button" onClick={() => add([textEl(doc, "subheading")])} className="w-full rounded-xl bg-paper px-4 py-2.5 text-left text-lg font-semibold ring-1 ring-line hover:ring-brand">Add a subheading</button>
      <button type="button" onClick={() => add([textEl(doc, "body")])} className="w-full rounded-xl bg-paper px-4 py-2 text-left text-sm ring-1 ring-line hover:ring-brand">Add body text</button>
      <button type="button" onClick={() => add([textEl(doc, "hindi")])} className="hindi w-full rounded-xl bg-paper px-4 py-2.5 text-left text-lg font-bold ring-1 ring-line hover:ring-brand">हिंदी में शीर्षक जोड़ें</button>
      <h3 className="pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted">Font combinations</h3>
      <div className="grid grid-cols-2 gap-2">
        {COMBOS.map((c) => (
          <button key={c.label} type="button" onClick={() => addCombo(c)} className="grid h-20 place-items-center rounded-xl bg-paper px-2 text-center ring-1 ring-line hover:ring-brand">
            <span style={{ fontFamily: `"${c.heading}"`, color: c.color, fontWeight: c.hw }} className="text-xl leading-tight">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- elements ---------------- */

const SHAPES: { shape: ShapeElement["shape"]; label: string; icon: React.ComponentType<{ className?: string }>; extra?: Partial<ShapeElement> }[] = [
  { shape: "rect", label: "Square", icon: Square },
  { shape: "rect", label: "Rounded", icon: RectangleHorizontal, extra: { cornerRadius: 40 } },
  { shape: "ellipse", label: "Circle", icon: Circle },
  { shape: "triangle", label: "Triangle", icon: Triangle },
  { shape: "star", label: "Star", icon: Star },
  { shape: "polygon", label: "Hexagon", icon: Hexagon },
  { shape: "line", label: "Line", icon: Minus },
  { shape: "arrow", label: "Arrow", icon: ArrowRight },
  { shape: "ring", label: "Ring", icon: CircleDot },
];

const ICON_SUGGEST = ["ph:phone-fill", "ph:whatsapp-logo-fill", "ph:map-pin-fill", "ph:globe-simple-fill", "ph:envelope-simple-fill", "ph:instagram-logo-fill", "ph:facebook-logo-fill", "ph:youtube-logo-fill", "ph:storefront-fill", "ph:shopping-bag-fill", "ph:tag-fill", "ph:percent-bold", "ph:sparkle-fill", "ph:star-fill", "ph:heart-fill", "ph:gift-fill", "ph:calendar-check-fill", "ph:clock-fill", "ph:truck-fill", "ph:seal-check-fill", "ph:fork-knife-fill", "ph:coffee-fill", "ph:scissors-fill", "ph:graduation-cap-fill"];

function ElementsPanel() {
  const doc = useEditor((s) => s.doc);
  const { brandColors } = useEditorCtx();
  const color = brandColors[0] ?? "#7955E9";
  const [q, setQ] = useState("");
  const [icons, setIcons] = useState<string[]>(ICON_SUGGEST);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const search = useCallback(async (term: string) => {
    if (!term.trim()) return setIcons(ICON_SUGGEST);
    setLoading(true);
    try {
      const r = await api<{ icons: string[] }>(`/api/icons/search?q=${encodeURIComponent(term.trim())}`);
      setIcons(r.icons);
    } catch (e) {
      toast.error(e);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const t = setTimeout(() => search(q), 400);
    return () => clearTimeout(t);
  }, [q, search]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Shapes</h3>
        <div className="grid grid-cols-3 gap-2">
          {SHAPES.map((s) => (
            <button key={s.label} type="button" onClick={() => add([shapeEl(doc, s.shape, color, s.extra)])} className="flex flex-col items-center gap-1 rounded-xl bg-paper py-3 text-[11px] ring-1 ring-line hover:ring-brand">
              <s.icon className="size-6 text-brand" />
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Festive & decorative</h3>
        <div className="grid grid-cols-4 gap-2">
          {MOTIF_KEYS.map((k) => (
            <button key={k} type="button" title={MOTIFS[k].name} onClick={() => add(motifEls(doc, k, color))} className="grid aspect-square place-items-center rounded-xl bg-paper p-2 ring-1 ring-line hover:ring-brand">
              <svg viewBox={`0 0 ${MOTIFS[k].box} ${MOTIFS[k].box}`} className="size-full" aria-label={MOTIFS[k].name}>
                {MOTIFS[k].layers.map((l, i) => <path key={i} d={l.path} fill={l.color ?? color} opacity={l.opacity ?? 1} />)}
              </svg>
            </button>
          ))}
        </div>
      </div>
      <AddQrBlock doc={doc} />
      <div className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Icons</h3>
        <SearchBox value={q} onChange={setQ} placeholder="Search 10,000+ icons" />
        {loading && <Loader2 className="mx-auto size-4 animate-spin text-muted" />}
        <div className="grid grid-cols-5 gap-1.5">
          {icons.map((name) => (
            <button key={name} type="button" title={name} onClick={() => add([iconEl(doc, name, color)])} className="grid aspect-square place-items-center rounded-lg bg-paper p-2 ring-1 ring-line hover:ring-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={iconUrl(name, "#101828")} alt={name} loading="lazy" className="size-full" />
            </button>
          ))}
        </div>
        {!loading && icons.length === 0 && <p className="text-center text-xs text-muted">No icons found.</p>}
        <p className="text-[11px] text-muted">Icons via Iconify — open-source sets (MIT/Apache/CC BY). Licences are listed on the Licences page.</p>
      </div>
    </div>
  );
}

/* ---------------- background ---------------- */

function BackgroundPanel() {
  const { brandColors } = useEditorCtx();
  const st = useEditor.getState;
  const solids = [...new Set([...brandColors, "#FFFFFF", "#FAF9F6", "#FFF4E0", "#FFE8E6", "#E8F7F0", "#EAE8FF", "#FFD447", "#FF6B4A", "#7955E9", "#B9EBD5", "#101828", "#101828", "#0B3D2E", "#7A1F3D", "#1F3A93", "#E76F51"])];
  const gradients = Object.values(PALETTES).slice(0, 18).map((p) => ({ type: "linear" as const, angle: 160, stops: [{ offset: 0, color: p.bg }, { offset: 1, color: p.bg2 ?? p.accent }] }));
  const [allPages, setAllPages] = useState(false);
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={allPages} onChange={(e) => setAllPages(e.target.checked)} className="accent-[#7955E9]" /> Apply to all pages
      </label>
      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Colours</h3>
        <div className="grid grid-cols-6 gap-2">
          {solids.map((c) => (
            <button key={c} type="button" aria-label={`Background ${c}`} onClick={() => st().setBackground({ type: "solid", color: c }, allPages)} className="aspect-square rounded-lg ring-1 ring-black/10 transition hover:scale-105" style={{ background: c }} />
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Gradients</h3>
        <div className="grid grid-cols-4 gap-2">
          {gradients.map((g, i) => (
            <button key={i} type="button" aria-label="Gradient background" onClick={() => st().setBackground(g, allPages)} className="aspect-square rounded-lg ring-1 ring-black/10 transition hover:scale-105" style={{ background: fillToCss(g) }} />
          ))}
        </div>
      </div>
      <p className="text-xs text-muted">To use a photo as the background, select an image on the page and choose “Set as background” in Uploads or Photos.</p>
    </div>
  );
}

/* ---------------- layers ---------------- */

function LayersPanel() {
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const selected = useEditor((s) => s.selected);
  const st = useEditor.getState;
  const list = [...page.elements].reverse();
  const label = (el: DesignElement) => el.name || (el.type === "text" ? el.text.slice(0, 28) : el.type);
  const move = (id: string, dir: -1 | 1) => {
    st().select([id]);
    st().reorder(dir === 1 ? "forward" : "backward");
  };
  return (
    <ul className="space-y-1" aria-label="Layers">
      {list.length === 0 && <li className="py-6 text-center text-sm text-muted">This page is empty.</li>}
      {list.map((el) => (
        <li key={el.id} className={cn("group flex items-center gap-2 rounded-lg px-2 py-1.5 ring-1", selected.includes(el.id) ? "bg-brand/5 ring-brand/40" : "ring-transparent hover:bg-ink/5")}>
          <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={(e) => st().select([el.id], e.shiftKey)}>
            <LayerThumb el={el} />
            <span className={cn("truncate text-xs", el.hidden && "text-muted line-through")}>{label(el)}</span>
            {el.groupId && <span className="rounded bg-ink/5 px-1 text-[9px] text-muted">G</span>}
          </button>
          <div className="flex opacity-60 group-hover:opacity-100">
            <button type="button" aria-label="Move up" onClick={() => move(el.id, 1)} className="rounded p-0.5 hover:bg-ink/10"><ChevronUp className="size-3.5" /></button>
            <button type="button" aria-label="Move down" onClick={() => move(el.id, -1)} className="rounded p-0.5 hover:bg-ink/10"><ChevronDown className="size-3.5" /></button>
            <button type="button" aria-label={el.hidden ? "Show" : "Hide"} onClick={() => st().updateElements([el.id], { hidden: !el.hidden })} className="rounded p-0.5 hover:bg-ink/10">{el.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
            <button type="button" aria-label={el.locked ? "Unlock" : "Lock"} onClick={() => st().updateElements([el.id], { locked: !el.locked })} className="rounded p-0.5 hover:bg-ink/10">{el.locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function LayerThumb({ el }: { el: DesignElement }) {
  const ref = useRef<HTMLSpanElement>(null);
  const cls = "grid size-7 shrink-0 place-items-center overflow-hidden rounded-md bg-paper ring-1 ring-line text-[10px] font-bold";
  if (el.type === "text") return <span ref={ref} className={cls}>T</span>;
  // eslint-disable-next-line @next/next/no-img-element
  if (el.type === "image") return <span className={cls}><img src={el.src} alt="" className="size-full object-cover" /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  if (el.type === "icon") return <span className={cls}><img src={iconUrl(el.icon, el.color)} alt="" className="size-5" /></span>;
  return <span className={cls}><span className="size-4 rounded-sm" style={{ background: fillToCss(el.fill) }} /></span>;
}
