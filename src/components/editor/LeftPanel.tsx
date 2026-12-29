"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutTemplate, Type, Shapes, Upload, Image as ImageIcon, PaintBucket, BadgeCheck, Layers, Sparkles, X, Loader2, Eye, EyeOff, Lock, Unlock,
  ChevronUp, ChevronDown, Check, Crown,
} from "lucide-react";
import type { DesignDoc, DesignElement } from "@/lib/design/types";
import { PALETTES } from "@/lib/design/generator";
import { api, cn } from "@/lib/client";
import { thumbSrc } from "@/lib/thumbs";
import { asTier, TIER_INFO } from "@/lib/tiers";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { aiOn, useEditorCtx, type LeftTab } from "./context";
import { iconLabel, textEl, resizeDoc } from "./ops";
import { fillToCss, iconUrl } from "./render-utils";
import { UploadsPanel, PhotosPanel } from "./AssetPanels";
import { ElementsPanel } from "./ElementsPanel";
import { Chip, PanelHeading, SearchBox, SideScroller } from "./controls";
import { placeElements } from "./place";
import { BrandPanel } from "./BrandPanel";
import { useSetBackground } from "./background";
import { AIPanel } from "./AIPanel";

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
  const { tab, openTab, ai } = useEditorCtx();
  // the AI tab only shows once an AI key is set on the server
  const tabs = aiOn(ai) ? TABS : TABS.filter((t) => t.id !== "ai");
  return (
    <div className="flex shrink-0">
      <nav className="fixed inset-x-0 bottom-0 z-40 flex gap-0.5 overflow-x-auto border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] md:static md:w-[72px] md:flex-col md:items-stretch md:overflow-y-auto md:border-r md:border-t-0 md:px-0 md:py-2" aria-label="Editor tools">
        {tabs.map((t) => (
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
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin px-4 pb-6">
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

const add = (els: DesignElement[]) => placeElements(els);

/* ---------------- templates ---------------- */

type TplCard = {
  id: string;
  title: string;
  width: number;
  height: number;
  isPremium: boolean;
  tier?: string;
  thumbnailUrl: string | null;
  updatedAt: string;
  format: string;
  category?: { slug: string; name: string; nameHi?: string | null } | null;
  festival?: { slug: string; name: string } | null;
};

type Facet = { value: string; label: string };
type TplSort = "trending" | "popular" | "newest";

/** Clone a template page with fresh element/group ids so applying the same template twice never duplicates ids. */
function cloneTemplatePage(page: DesignDoc["pages"][number], templateId: string | undefined, keepPageId?: string): DesignDoc["pages"][number] {
  const groups = new Map<string, string>();
  return {
    ...structuredClone(page),
    id: keepPageId ?? crypto.randomUUID().slice(0, 8),
    templateId, // remembered so the download costs what this template costs
    elements: page.elements.map((el) => ({
      ...structuredClone(el),
      id: crypto.randomUUID().slice(0, 10),
      groupId: el.groupId ? (groups.get(el.groupId) ?? groups.set(el.groupId, crypto.randomUUID().slice(0, 8)).get(el.groupId)) : undefined,
    })),
  };
}

function TemplatesPanel() {
  const doc = useEditor((s) => s.doc);
  const { mode } = useEditorCtx();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<TplCard[]>([]);
  const [categories, setCategories] = useState<Facet[]>([]);
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<TplSort>("popular");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const [sameSize, setSameSize] = useState(true);
  const toast = useToast();

  useEffect(() => {
    api<{ categories: Facet[] }>("/api/templates/facets")
      .then((r) => setCategories(r.categories ?? []))
      .catch(() => setCategories([]));
  }, []);

  const load = useCallback(
    async (nextPage: number, append: boolean) => {
      setLoading(true);
      try {
        const p = new URLSearchParams({ pageSize: "40", page: String(nextPage), sort });
        if (q.trim()) p.set("q", q.trim());
        if (category) p.set("category", category);
        // the server picks the shape, so the count and "Load more" are right too
        if (sameSize) p.set("ratio", String(doc.width / doc.height));
        const r = await api<{ items: TplCard[]; total: number; page: number; pages: number }>(`/api/templates?${p}`);
        setItems((cur) => (append ? [...cur, ...r.items] : r.items));
        setTotal(r.total);
        setPage(r.page);
        setPages(r.pages);
      } catch (e) {
        toast.error(e);
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, category, sort, sameSize, doc.width, doc.height],
  );

  useEffect(() => {
    const t = setTimeout(() => load(1, false), q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const apply = async (t: TplCard, asNewPage: boolean) => {
    const st = useEditor.getState();
    const hasContent = st.doc.pages[st.pageIndex].elements.length > 0;
    setApplying(t.id);
    try {
      const r = await api<{ template: { design: DesignDoc } }>(`/api/templates/${t.id}`);
      let tdoc = r.template.design;
      if (tdoc.width !== st.doc.width || tdoc.height !== st.doc.height) tdoc = resizeDoc(tdoc, st.doc.width, st.doc.height);
      const at = st.pageIndex;
      st.commitDoc((d) => {
        const incoming = tdoc.pages.map((p, i) => cloneTemplatePage(p, mode === "design" ? t.id : undefined, !asNewPage && i === 0 ? d.pages[at].id : undefined));
        const nextPages = asNewPage
          ? [...d.pages.slice(0, at + 1), ...incoming, ...d.pages.slice(at + 1)]
          : [...d.pages.slice(0, at), ...incoming, ...d.pages.slice(at + 1)];
        return { ...d, durationMs: d.durationMs ?? tdoc.durationMs, pages: nextPages };
      });
      if (asNewPage) st.setPage(at + 1);
      st.select([]);
      const tier = asTier(t.tier, t.isPremium);
      const paid = tier !== "ESSENTIALS" && mode === "design" ? ` It's in the ${TIER_INFO[tier].label} set, so check the credits in Download.` : "";
      if (asNewPage) toast.undo(`Template added as a new page.${paid}`, () => useEditor.getState().undo());
      else if (hasContent) toast.undo(`Page replaced with the template.${paid}`, () => useEditor.getState().undo());
      else toast.success(`Template applied. Every part can be edited.${paid}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setApplying(null);
    }
  };

  return (
    <div className="space-y-3">
      <SearchBox value={q} onChange={setQ} placeholder="Search templates" />
      {categories.length > 0 && (
        <SideScroller label="Template categories">
          {[{ value: "", label: "All" }, ...categories].map((c) => (
            <Chip key={c.value || "all"} active={category === c.value} onClick={() => setCategory(c.value)}>{c.label}</Chip>
          ))}
        </SideScroller>
      )}
      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setSameSize(!sameSize)}
          aria-pressed={sameSize}
          title={sameSize ? "Showing only this size. Click to see all sizes." : "Showing all sizes. Click to see only this size."}
          className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition", sameSize ? "bg-brand-soft text-brand" : "bg-ink/5 text-ink/60 hover:text-ink")}
        >
          {sameSize && <Check className="size-3" />}
          {doc.width}×{doc.height}
        </button>
        <span className="ml-auto tabular-nums text-muted" aria-live="polite">
          {loading && items.length === 0 ? "Loading…" : total ? `${items.length} of ${total}` : `${items.length}`}
        </span>
        <select aria-label="Sort templates" value={sort} onChange={(e) => setSort(e.target.value as TplSort)} className="cursor-pointer rounded-md bg-transparent py-0.5 pl-1 pr-0 font-medium text-ink/80 outline-none hover:text-ink">
          <option value="popular">Popular</option>
          <option value="trending">Trending</option>
          <option value="newest">Newest</option>
        </select>
      </div>
      {loading && items.length === 0 && <Loader2 className="mx-auto size-5 animate-spin text-muted" />}
      <div className="columns-2 gap-2">
        {items.map((t) => (
          <div key={t.id} className="group relative mb-2 break-inside-avoid overflow-hidden rounded-xl bg-paper ring-1 ring-line transition hover:ring-brand">
            <button type="button" onClick={() => apply(t, false)} disabled={applying === t.id} className="block w-full text-left" title={`Use “${t.title}” on this page`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbSrc(t)} alt={t.title} loading="lazy" className="w-full" style={{ aspectRatio: `${t.width}/${t.height}` }} />
              <span className="block px-2 py-1.5">
                <span className="block truncate text-[11px] font-semibold text-ink">{t.title}</span>
                <span className="block truncate text-[10px] text-muted">{t.festival?.name ?? t.category?.name ?? t.format}</span>
              </span>
            </button>
            {t.isPremium && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-sun text-ink" title="Premium template"><Crown className="size-3" /></span>}
            <button
              type="button"
              onClick={() => apply(t, true)}
              disabled={applying === t.id}
              title="Add as a new page"
              aria-label={`Add “${t.title}” as a new page`}
              className="absolute bottom-12 right-1.5 grid size-7 place-items-center rounded-full bg-white/95 text-base font-bold text-brand shadow ring-1 ring-line transition hover:bg-brand hover:text-white"
            >
              {applying === t.id ? <Loader2 className="size-3.5 animate-spin" /> : "+"}
            </button>
          </div>
        ))}
      </div>
      {!loading && items.length === 0 && <p className="text-center text-sm text-muted">No templates found{sameSize ? ` in ${doc.width}×${doc.height}. Tap the size above to see all sizes.` : "."}</p>}
      {page < pages && (
        <button type="button" disabled={loading} onClick={() => load(page + 1, true)} className="w-full rounded-xl bg-paper py-2.5 text-sm font-semibold ring-1 ring-line transition hover:ring-brand disabled:opacity-50">
          {loading ? "Loading…" : "Load more templates"}
        </button>
      )}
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
      <PanelHeading className="mb-0 pt-3">Font combinations</PanelHeading>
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

/* ---------------- background ---------------- */


/** Locally generated pattern backgrounds (no external assets, no licence issues). */
function patternSrc(kind: string, base: string, ink: string): string {
  const tile =
    kind === "dots"
      ? `<circle cx="18" cy="18" r="5" fill="${ink}" fill-opacity="0.35"/><circle cx="54" cy="54" r="5" fill="${ink}" fill-opacity="0.2"/>`
      : kind === "grid"
        ? `<path d="M72 0H0V72" fill="none" stroke="${ink}" stroke-opacity="0.25" stroke-width="2"/>`
        : kind === "diagonal"
          ? `<path d="M-18 18L18 -18M0 72L72 0M54 90L90 54" stroke="${ink}" stroke-opacity="0.3" stroke-width="10"/>`
          : kind === "rings"
            ? `<circle cx="36" cy="36" r="24" fill="none" stroke="${ink}" stroke-opacity="0.35" stroke-width="5"/><circle cx="36" cy="36" r="8" fill="${ink}" fill-opacity="0.35"/>`
            : kind === "waves"
              ? `<path d="M0 36 Q18 12 36 36 T72 36" fill="none" stroke="${ink}" stroke-opacity="0.4" stroke-width="5" stroke-linecap="round"/>`
              : `<circle cx="14" cy="16" r="6" fill="${ink}"/><rect x="42" y="8" width="14" height="6" rx="3" fill="${ink}" fill-opacity="0.6" transform="rotate(30 49 11)"/><path d="M18 52l5 10 10 1-8 7 2 10-9-6-9 6 2-10-8-7 10-1z" fill="${ink}" fill-opacity="0.75"/><circle cx="58" cy="58" r="5" fill="${ink}" fill-opacity="0.5"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><defs><pattern id="p" width="72" height="72" patternUnits="userSpaceOnUse">${tile}</pattern></defs><rect width="1080" height="1080" fill="${base}"/><rect width="1080" height="1080" fill="url(#p)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const PATTERNS: { kind: string; label: string; base: string; ink: string }[] = [
  { kind: "dots", label: "Dots", base: "#FFF4E0", ink: "#FF6B4A" },
  { kind: "grid", label: "Grid", base: "#FAF9F6", ink: "#7955E9" },
  { kind: "diagonal", label: "Stripes", base: "#101828", ink: "#FFD447" },
  { kind: "rings", label: "Rings", base: "#EAE8FF", ink: "#7955E9" },
  { kind: "waves", label: "Waves", base: "#E8F7F0", ink: "#2A9D8F" },
  { kind: "confetti", label: "Confetti", base: "#7A1F3D", ink: "#FFD447" },
  { kind: "dots", label: "Night dots", base: "#1F3A93", ink: "#FFFFFF" },
  { kind: "confetti", label: "Party", base: "#FFF4E0", ink: "#E63946" },
];

function BackgroundPanel() {
  const { brandColors } = useEditorCtx();
  const setBackground = useSetBackground();
  const st = () => ({ setBackground });
  const solids = [...new Set([...brandColors, "#FFFFFF", "#FAF9F6", "#FFF4E0", "#FFE8E6", "#E8F7F0", "#EAE8FF", "#FFD447", "#FF6B4A", "#7955E9", "#B9EBD5", "#101828", "#0B3D2E", "#7A1F3D", "#1F3A93", "#E76F51"])];
  const gradients = Object.values(PALETTES).slice(0, 18).map((p) => ({ type: "linear" as const, angle: 160, stops: [{ offset: 0, color: p.bg }, { offset: 1, color: p.bg2 ?? p.accent }] }));
  const [allPages, setAllPages] = useState(false);
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={allPages} onChange={(e) => setAllPages(e.target.checked)} className="accent-[#7955E9]" /> Apply to all pages
      </label>
      <div>
        <PanelHeading>Colours</PanelHeading>
        <div className="grid grid-cols-6 gap-2">
          {solids.map((c) => (
            <button key={c} type="button" aria-label={`Background ${c}`} onClick={() => st().setBackground({ type: "solid", color: c }, allPages)} className="aspect-square rounded-lg ring-1 ring-black/10 transition hover:scale-105" style={{ background: c }} />
          ))}
        </div>
      </div>
      <div>
        <PanelHeading>Gradients</PanelHeading>
        <div className="grid grid-cols-4 gap-2">
          {gradients.map((g, i) => (
            <button key={i} type="button" aria-label="Gradient background" onClick={() => st().setBackground(g, allPages)} className="aspect-square rounded-lg ring-1 ring-black/10 transition hover:scale-105" style={{ background: fillToCss(g) }} />
          ))}
        </div>
      </div>
      <div>
        <PanelHeading>Patterns</PanelHeading>
        <div className="grid grid-cols-4 gap-2">
          {PATTERNS.map((p) => {
            const src = patternSrc(p.kind, p.base, p.ink);
            return (
              <button key={p.label} type="button" aria-label={`${p.label} pattern background`} title={p.label} onClick={() => st().setBackground({ type: "image", src }, allPages)} className="aspect-square rounded-lg ring-1 ring-black/10 transition hover:scale-105" style={{ backgroundImage: `url("${src}")`, backgroundSize: "cover" }} />
            );
          })}
        </div>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 text-sm ring-1 ring-line">
        <span className="font-medium">Custom colour</span>
        <input type="color" aria-label="Custom background colour" defaultValue="#7955E9" onChange={(e) => st().setBackground({ type: "solid", color: e.target.value }, allPages)} className="size-9 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
      </label>
      <p className="text-xs text-muted">To use a photo: in Uploads or Photos, press the background button on the picture. Or right-click a photo on the page and choose “Set as background”.</p>
    </div>
  );
}

/* ---------------- layers ---------------- */

function LayersPanel() {
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const selected = useEditor((s) => s.selected);
  const st = useEditor.getState;
  const list = [...page.elements].reverse();
  const label = (el: DesignElement) => (el.type === "icon" && el.name === el.icon ? iconLabel(el.icon) : el.name) || (el.type === "text" ? el.text.slice(0, 28) : el.type);
  const move = (id: string, dir: -1 | 1) => {
    st().selectOnly(id);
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
