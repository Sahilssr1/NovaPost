"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, ChevronDown, ExternalLink, Loader2, Plus, Shuffle, Wand2 } from "lucide-react";
import type { BrandRole, DesignDoc, DesignElement, TextElement } from "@/lib/design/types";
import { api, cn } from "@/lib/client";
import { FONT_STYLES, fontOf, startingColors, type BrandAsset, type FontStyleKey } from "@/lib/brand";
import { loadFont } from "@/lib/design/google-fonts";
import { useToast } from "@/components/ui/Toast";
import { GuideText } from "@/components/brand/parts";
import { usePlaceImage } from "./AssetPanels";
import { useSetBackground } from "./background";
import { applyMyBrand, brandColours, brandText, canWrite, isPainted, logoRatio, type BrandParts } from "./brand-apply";
import { useEditorCtx } from "./context";
import { brandTextEl, brandValue, cloneTemplatePage, imageEl, logoIn, resizeDoc, type BrandKit } from "./ops";
import { dragToPage, placeElements, type Spot } from "./place";
import { withTextBox } from "./render-utils";
import { useEditor } from "./store";
import { setFont } from "./text-actions";

const DETAILS: { role: BrandRole; label: string }[] = [
  { role: "brand.name", label: "Business name" },
  { role: "brand.tagline", label: "Tagline" },
  { role: "brand.phone", label: "Phone" },
  { role: "brand.whatsapp", label: "WhatsApp" },
  { role: "brand.website", label: "Website" },
  { role: "brand.email", label: "Email" },
  { role: "brand.address", label: "Address" },
  { role: "brand.social", label: "Social handle" },
];

/** On a phone the panel covers the page, so it closes after something was added. */
const useClosePanel = () => {
  const { openTab } = useEditorCtx();
  return useCallback(() => {
    if (window.innerWidth < 768) openTab(null);
  }, [openTab]);
};

export function BrandPanel() {
  const { kits, activeKit, setActiveKit } = useEditorCtx();
  if (!activeKit)
    return (
      <div className="space-y-3 py-4 text-center text-sm text-muted">
        <p>Save your logo, colours, fonts and details once. Then give any design your look with one tap.</p>
        <Link href="/dashboard/brand" target="_blank" className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white"><Plus className="size-4" /> Create brand kit</Link>
      </div>
    );
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        {kits.length > 1 ? (
          <select aria-label="Brand kit" value={activeKit.id} onChange={(e) => setActiveKit(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 py-2 text-sm font-semibold">
            {kits.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        ) : (
          <p className="min-w-0 flex-1 truncate font-semibold">{activeKit.name}</p>
        )}
        <Link href={`/dashboard/brand?kit=${activeKit.id}`} target="_blank" className="inline-flex min-h-9 shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:underline">Edit <ExternalLink className="size-3.5" /></Link>
      </div>
      <Apply key={activeKit.id} kit={activeKit} />
      <Colours kit={activeKit} />
      <Fonts kit={activeKit} />
      <Pictures kit={activeKit} />
      <Lines kit={activeKit} />
      <Details kit={activeKit} />
      <Templates />
    </div>
  );
}

function Block({ title, part, kit, right, children }: { title: string; part?: keyof BrandKit["assets"]["guides"]; kit?: BrandKit; right?: React.ReactNode; children: React.ReactNode }) {
  const guide = part && kit?.assets.guides[part];
  const has = guide && (guide.note.trim() || guide.dos.trim() || guide.donts.trim());
  const [open, setOpen] = useState(false);
  return (
    <section>
      <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="flex items-center gap-3">
          {has && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-ink">Guidelines <ChevronDown className={cn("size-3.5 transition", open && "rotate-180")} /></button>}
          {right}
        </span>
      </div>
      {has && open && <div className="mb-3"><GuideText guide={guide} small /></div>}
      {children}
    </section>
  );
}

/* ---------------- one button for everything ---------------- */

function Apply({ kit }: { kit: BrandKit }) {
  const toast = useToast();
  const starting = startingColors(kit.colors);
  const [parts, setParts] = useState<BrandParts>({ details: true, colors: kit.colors.length > 0 && !starting, fonts: true });
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await applyMyBrand(kit, parts);
      const missing = r.missing.length ? ` Not in your kit yet: ${r.missing.join(", ")}.` : "";
      if (r.changed) toast.undo(`Your brand is on this design.${missing}`, () => useEditor.getState().undo());
      else toast.info(missing ? `Nothing changed.${missing}` : "This design already has your brand.");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-2xl bg-brand-soft p-3.5">
      <button type="button" onClick={run} disabled={busy || !(parts.details || parts.colors || parts.fonts)} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} Apply my brand
      </button>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
        {([["details", "Details"], ["colors", "Colours"], ["fonts", "Fonts"]] as const).map(([k, label]) => (
          <label key={k} className="flex min-h-7 cursor-pointer items-center gap-1.5 text-sm">
            <input type="checkbox" checked={parts[k]} disabled={k === "colors" && !kit.colors.length} onChange={(e) => setParts({ ...parts, [k]: e.target.checked })} className="size-4 accent-brand" /> {label}
          </label>
        ))}
      </div>
      {starting && <p className="mt-1.5 text-xs text-muted">Your colours are still our starting colours. Choose your own in the brand kit.</p>}
    </div>
  );
}

/* ---------------- colours ---------------- */

function Colours({ kit }: { kit: BrandKit }) {
  const toast = useToast();
  const setBackground = useSetBackground();
  const selected = useEditor((s) => s.selected);
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const many = useEditor((s) => s.doc.pages.length > 1);
  const palettes = [{ name: "Main colours", colors: kit.colors }, ...kit.assets.palettes].filter((p) => p.colors.length);
  if (!palettes.length) return null;
  const one = (c: string) => {
    if (!selected.length) return setBackground({ type: "solid", color: c });
    useEditor.getState().updateElements(selected, (el) => (el.type === "text" || el.type === "shape" ? { fill: { type: "solid", color: c } } : el.type === "icon" ? { color: c } : {}));
  };
  const paint = (colors: string[], all: boolean) => {
    if (!brandColours(colors, all)) toast.info(all ? "All pages already have these colours." : "There is nothing here to recolour. Photos and locked parts keep their colours.");
  };
  return (
    <Block title="Colours" part="colors" kit={kit}>
      <div className="space-y-3">
        {palettes.map((p, i) => {
          const on = isPainted(page, p.colors);
          return (
            <div key={i} className="rounded-2xl p-3 ring-1 ring-line">
              <p className="mb-2 truncate text-xs text-muted">{p.name || "Palette"}</p>
              <div className="flex flex-wrap gap-1.5">
                {p.colors.map((c, j) => <button key={j} type="button" onClick={() => one(c)} title={selected.length ? "Colour what is selected" : "Use as background"} aria-label={`Brand colour ${c}`} className="size-8 rounded-lg ring-1 ring-black/15 transition hover:scale-105 dark:ring-white/25" style={{ background: c }} />)}
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <button type="button" onClick={() => paint(p.colors, false)} className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-paper px-2 text-sm font-semibold ring-1 ring-line hover:ring-brand"><Shuffle className="size-4" /> {on ? "Shuffle" : "Use on page"}</button>
                {many && on && <button type="button" onClick={() => paint(p.colors, true)} className="min-h-9 flex-1 rounded-lg px-2 text-sm font-semibold ring-1 ring-line hover:ring-brand">All pages</button>}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted">{selected.length ? "Tap a colour to use it on what is selected." : "Tap a colour to use it as the background."}</p>
    </Block>
  );
}

/* ---------------- fonts ---------------- */

function Fonts({ kit }: { kit: BrandKit }) {
  const toast = useToast();
  const close = useClosePanel();
  const selected = useEditor((s) => s.selected);
  const styles = FONT_STYLES.map((s) => ({ ...s, font: fontOf(kit.fonts, s.key) })).filter((s) => s.font);
  const fonts = styles.map((s) => s.font).join();
  useEffect(() => {
    for (const f of new Set(fonts.split(",").filter(Boolean))) void loadFont(f).catch(() => undefined);
  }, [fonts]);
  if (!styles.length) return null;
  const texts = () => {
    const st = useEditor.getState();
    return st.doc.pages[st.pageIndex].elements.filter((e): e is TextElement => e.type === "text" && st.selected.includes(e.id));
  };
  const pick = (key: FontStyleKey, font: string, sample: string, at?: Spot) => {
    const els = at ? [] : texts();
    if (!els.length) {
      void addText(kit, key, sample, at);
      return close();
    }
    const can = els.filter((e) => canWrite(font, e.text));
    if (can.length) void setFont(can, font);
    if (can.length < els.length) toast.info(`${font} has no letters for this language, so that text keeps its font.`);
  };
  return (
    <Block title="Fonts" part="fonts" kit={kit}>
      <ul className="space-y-1.5">
        {styles.map((s) => (
          <li key={s.key}>
            <button type="button" onClick={() => pick(s.key, s.font!, s.label)} {...dragToPage((at) => pick(s.key, s.font!, s.label, at))} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left ring-1 ring-line hover:ring-brand">
              <span className={cn("truncate", s.size > 0.055 ? "text-xl" : s.size > 0.04 ? "text-lg" : s.size > 0.03 ? "text-base" : "text-sm", s.key === "quote" && "italic")} style={{ fontFamily: `"${s.font}", sans-serif`, fontWeight: s.weight }}>{s.label}</span>
              <span className="max-w-[45%] shrink-0 truncate text-xs text-muted">{s.font}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-muted">{selected.length ? "Tap to give the selected text this font." : "Tap to add a text in this style."}</p>
    </Block>
  );
}

async function addText(kit: BrandKit, key: FontStyleKey, text: string, at?: Spot) {
  const el = brandText(kit, key, text);
  await Promise.race([loadFont(el.fontFamily).then(() => document.fonts.load(`${el.fontWeight} 24px "${el.fontFamily}"`, text)).catch(() => undefined), new Promise((r) => setTimeout(r, 2000))]);
  placeElements([{ ...el, ...withTextBox(el, { text }) }], at);
}

/* ---------------- logos, photos, graphics ---------------- */

function Pictures({ kit }: { kit: BrandKit }) {
  const place = usePlaceImage();
  const close = useClosePanel();
  const { logos, photos, graphics } = kit.assets;
  const allLogos: BrandAsset[] = kit.logoUrl ? [logos.find((l) => l.url === kit.logoUrl) ?? { url: kit.logoUrl, name: "Logo" }, ...logos.filter((l) => l.url !== kit.logoUrl)] : logos;

  const addLogo = async (a: BrandAsset, at?: Spot) => {
    const ratio = a.width && a.height ? a.width / a.height : await logoRatio(a.url);
    const st = useEditor.getState();
    const sel = st.selected.length === 1 ? st.doc.pages[st.pageIndex].elements.find((e) => e.id === st.selected[0]) : undefined;
    if (!at && sel?.type === "image" && sel.role === "brand.logo") st.updateElements([sel.id], logoIn(sel, a.url, ratio));
    else {
      const side = Math.min(st.doc.width, st.doc.height) * 0.24;
      placeElements([imageEl(st.doc, a.url, undefined, { role: "brand.logo", name: "Logo", width: ratio >= 1 ? side : side * ratio, height: ratio >= 1 ? side / ratio : side } as Partial<DesignElement>)], at);
    }
    close();
  };
  const addPicture = (a: BrandAsset, at?: Spot) => place(a.url, a, { name: a.name || "Image" }, at);

  return (
    <>
      {allLogos.length > 0 && <Block title="Logos" part="logos" kit={kit}><Tiles items={allLogos} noun="logo" onPick={(a, at) => void addLogo(a, at)} /></Block>}
      {photos.length > 0 && <Block title="Photos" part="photos" kit={kit}><Tiles items={photos} noun="photo" cover onPick={addPicture} /></Block>}
      {graphics.length > 0 && <Block title="Graphics" part="graphics" kit={kit}><Tiles items={graphics} noun="graphic" onPick={addPicture} /></Block>}
    </>
  );
}

function Tiles({ items, noun, cover, onPick }: { items: BrandAsset[]; noun: string; cover?: boolean; onPick: (a: BrandAsset, at?: Spot) => void }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {(all ? items : items.slice(0, 6)).map((a) => (
          <li key={a.url}>
            <button type="button" onClick={() => onPick(a)} {...dragToPage((at) => onPick(a, at))} title={a.name || `Add this ${noun}`} aria-label={`Add ${a.name || noun}`} className="grid aspect-square w-full grid-rows-1 place-items-center overflow-hidden rounded-xl bg-[repeating-conic-gradient(#EEF0F4_0%_25%,#fff_0%_50%)] bg-[length:12px_12px] ring-1 ring-line hover:ring-2 hover:ring-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt="" loading="lazy" draggable={false} className={cover ? "size-full object-cover" : "max-h-full max-w-full object-contain p-1.5"} />
            </button>
          </li>
        ))}
      </ul>
      {items.length > 6 && <button type="button" onClick={() => setAll(!all)} className="mt-2 text-sm font-semibold text-brand hover:underline">{all ? "Show fewer" : `Show all ${items.length}`}</button>}
    </>
  );
}

/* ---------------- words ---------------- */

function Lines({ kit }: { kit: BrandKit }) {
  const close = useClosePanel();
  const lines = kit.assets.lines.filter((l) => l.trim());
  const voice = kit.assets.voice.trim();
  if (!lines.length && !voice) return null;
  return (
    <Block title="Brand voice" part="voice" kit={kit}>
      {voice && <p className="mb-2 whitespace-pre-line rounded-xl bg-paper p-3 text-sm">{voice}</p>}
      <ul className="space-y-1.5">
        {lines.map((l, i) => (
          <li key={i}>
            <button type="button" onClick={() => { void addText(kit, "subheading", l); close(); }} {...dragToPage((at) => void addText(kit, "subheading", l, at))} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ring-1 ring-line hover:ring-brand"><span className="min-w-0 break-words">{l}</span><Plus className="size-4 shrink-0 text-muted" /></button>
          </li>
        ))}
      </ul>
    </Block>
  );
}

function Details({ kit }: { kit: BrandKit }) {
  const close = useClosePanel();
  const filled = DETAILS.map((d) => ({ ...d, v: brandValue(kit, d.role) })).filter((d) => d.v);
  const add = (role: BrandRole, v: string, at?: Spot) => {
    placeElements([brandTextEl(useEditor.getState().doc, role, v)], at);
    if (!at) close();
  };
  return (
    <Block title="Business details">
      {filled.length ? (
        <ul className="space-y-1.5">
          {filled.map((d) => (
            <li key={d.role}>
              <button type="button" onClick={() => add(d.role, d.v!)} {...dragToPage((at) => add(d.role, d.v!, at))} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ring-1 ring-line hover:ring-brand">
                <span className="min-w-0"><span className="block text-xs text-muted">{d.label}</span><span className="block truncate">{d.v}</span></span>
                <Plus className="size-4 shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Link href={`/dashboard/brand?kit=${kit.id}&open=details`} target="_blank" className="text-sm font-semibold text-brand hover:underline">Add your name, phone and address</Link>
      )}
    </Block>
  );
}

/* ---------------- brand templates ---------------- */

type Item = { id: string; title: string; thumbnailUrl: string | null; updatedAt: string };

function Templates() {
  const { id, title } = useEditorCtx();
  const toast = useToast();
  const close = useClosePanel();
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    api<{ items: Item[] }>("/api/designs?brandTemplates=1&pageSize=60").then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  if (!items) return null;
  const saved = items.some((d) => d.id === id);
  const others = items.filter((d) => d.id !== id);

  const mark = async () => {
    setBusy(id);
    try {
      await api(`/api/designs/${id}`, { method: "PATCH", json: { brandTemplate: !saved } });
      setItems((x) => (saved ? x!.filter((d) => d.id !== id) : [{ id, title, thumbnailUrl: null, updatedAt: new Date().toISOString() }, ...x!]));
      toast.success(saved ? "Taken out of brand templates." : "Saved as a brand template. Use it for your next design from the Brand kit page.");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };
  /** An empty page is filled; otherwise the template comes as a new page, so nothing is lost. */
  const use = async (t: Item) => {
    setBusy(t.id);
    try {
      const r = await api<{ design: { data: DesignDoc; templateId: string | null } }>(`/api/designs/${t.id}`);
      const st = useEditor.getState();
      const { width, height } = st.doc;
      const tdoc = r.design.data.width === width && r.design.data.height === height ? r.design.data : resizeDoc(r.design.data, width, height);
      const at = st.pageIndex;
      const empty = !st.doc.pages[at].elements.length;
      st.commitDoc((d) => {
        // each page keeps the note which template it came from, so the download price stays right
        const pages = tdoc.pages.map((p, i) => cloneTemplatePage(p, p.templateId ?? r.design.templateId ?? undefined, empty && i === 0 ? d.pages[at].id : undefined));
        return { ...d, durationMs: d.durationMs ?? tdoc.durationMs, pages: [...d.pages.slice(0, empty ? at : at + 1), ...pages, ...d.pages.slice(at + 1)] };
      });
      if (!empty) st.setPage(at + 1);
      st.select([]);
      toast.undo(empty ? "Brand template added." : "Brand template added as a new page.", () => useEditor.getState().undo());
      close();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Block title="Brand templates">
      {others.length > 0 && (
        <ul className="mb-3 grid grid-cols-2 gap-2">
          {others.map((d) => (
            <li key={d.id} className="min-w-0">
              <button type="button" disabled={!!busy} onClick={() => void use(d)} title={`Use ${d.title}`} className="relative grid aspect-[4/3] w-full grid-rows-1 place-items-center overflow-hidden rounded-xl bg-paper p-1.5 ring-1 ring-line hover:ring-2 hover:ring-brand">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.thumbnailUrl ?? `/api/designs/${d.id}/preview?v=${new Date(d.updatedAt).getTime()}`} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                {busy === d.id && <span className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="size-5 animate-spin text-brand" /></span>}
              </button>
              <p className="mt-1 truncate text-xs text-muted">{d.title}</p>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={mark} disabled={!!busy} className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-line hover:ring-brand disabled:opacity-50">
        <BadgeCheck className={cn("size-4", saved && "text-brand")} /> {saved ? "This is a brand template. Remove" : "Save this design as a brand template"}
      </button>
    </Block>
  );
}
