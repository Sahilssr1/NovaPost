"use client";
import type { DesignDoc, DesignPage, TextElement } from "@/lib/design/types";
import { brandRecolor, lookCount } from "@/lib/design/brand-colors";
import { FONTS } from "@/lib/design/fonts";
import { fontWeights, loadFont } from "@/lib/design/google-fonts";
import { contrast, FONT_STYLES, fontOf, type FontStyleKey } from "@/lib/brand";
import { applyBrand, inkFor, textEl, type BrandKit } from "./ops";
import { fitText, imageSize, loadImage, textLineCount } from "./render-utils";
import { useEditor } from "./store";

/** What "Apply my brand" does: details, colours and fonts, for one page or the whole design. */

/* ---------- colours ---------- */

/** Pages painted in brand colours remember how they were before, so Shuffle always starts from the real design. */
const painted = new WeakMap<DesignPage, { base: DesignPage; turn: number; palette: string }>();

/** Paints the pages. `next` = another arrangement than the one that is there now. Null when nothing would change. */
function paintPages(doc: DesignDoc, palette: string[], pages: number[], lead: number, next: boolean): DesignDoc | null {
  const key = palette.join();
  const looks = lookCount(palette);
  if (!looks) return null;
  const was = painted.get(doc.pages[lead]);
  const known = was?.palette === key ? was : null;
  const start = known ? known.turn + (next ? 1 : 0) : 0;
  const bases = { ...doc, pages: doc.pages.map((p) => painted.get(p)?.base ?? p) };
  for (let i = 0; i < looks; i++) {
    const turn = (start + i) % looks;
    // page by page: the page people are looking at stays exactly as they chose it
    const done = new Map(pages.map((n) => [n, brandRecolor(bases, palette, turn, [n]).pages[n]]));
    if ([...done].every(([n, p]) => JSON.stringify(p) === JSON.stringify(doc.pages[n]))) {
      if (known && !next) return null; // already wearing these colours: only Shuffle moves on
      continue;
    }
    for (const [n, p] of done) painted.set(p, { base: bases.pages[n], turn, palette: key });
    return { ...doc, pages: doc.pages.map((p, n) => done.get(n) ?? p) };
  }
  return null;
}

/** The colour buttons in the Brand panel: first press applies the palette, every next press shuffles it. */
export function brandColours(palette: string[], all: boolean): boolean {
  const st = useEditor.getState();
  const doc = paintPages(st.doc, palette, all ? st.doc.pages.map((_, i) => i) : [st.pageIndex], st.pageIndex, !all);
  if (!doc) return false;
  st.commitDoc(() => doc);
  return true;
}
export const isPainted = (page: DesignPage | undefined, palette: string[]) => !!page && painted.get(page)?.palette === palette.join();

/* ---------- fonts ---------- */

const SCRIPTS: [RegExp, string][] = [[/[\u0900-\u097F]/, "devanagari"], [/[\u0A80-\u0AFF]/, "gujarati"], [/[\u0B80-\u0BFF]/, "tamil"], [/[\u0980-\u09FF]/, "bengali"], [/[\u0A00-\u0A7F\u0B00-\u0B7F\u0C00-\u0DFF]/, "other"]];
/** False when the text has letters this font can't draw (Hindi in an English font). */
export function canWrite(family: string, text: string) {
  const need = SCRIPTS.filter(([re]) => re.test(text)).map(([, s]) => s);
  return !need.length || (need.length === 1 && FONTS.find((f) => f.family === family)?.category === need[0]);
}
const nearestWeight = (family: string, w: number) => fontWeights(family).reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));

/** Which text style a text is, by its size on the page. */
export function styleOf(doc: DesignDoc, el: TextElement): FontStyleKey {
  const r = el.fontSize / Math.min(doc.width, doc.height);
  return r >= 0.07 ? "title" : r >= 0.05 ? "heading" : r >= 0.034 ? "subheading" : r >= 0.019 ? "body" : "caption";
}

function withFonts(doc: DesignDoc, kit: BrandKit): { doc: DesignDoc; changed: number } {
  let changed = 0;
  const pages = doc.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      if (el.type !== "text" || el.locked) return el;
      const style = styleOf(doc, el);
      const font = fontOf(kit.fonts, style);
      if (!font || font === el.fontFamily || !canWrite(font, el.text)) return el;
      changed++;
      // poster fonts are heavy but have only one weight, "400": a headline must not turn thin
      const heavy = fontWeights(el.fontFamily).length === 1 && (style === "title" || style === "heading") ? 700 : 0;
      const next = { ...el, fontFamily: font, fontWeight: nearestWeight(font, Math.max(el.fontWeight, heavy)), autoFit: true };
      if (el.curve) return next;
      // the box stays and so does the number of lines; letters that are wider now are made smaller
      const now = el.autoFit ? fitText(el) : el.fontSize;
      const lines = textLineCount({ ...el, fontSize: now });
      let size = now;
      while (size > now * 0.55 && textLineCount({ ...next, fontSize: size }) > lines) size *= 0.97;
      return { ...next, fontSize: Math.round(size * 100) / 100 };
    }),
  }));
  return changed ? { doc: { ...doc, pages }, changed } : { doc, changed };
}

/* ---------- everything together ---------- */

export type BrandParts = { details: boolean; colors: boolean; fonts: boolean };

/** Applies the chosen parts to every page as one step (one Undo). */
export async function applyMyBrand(kit: BrandKit, parts: BrandParts) {
  const fonts = parts.fonts ? [...new Set(FONT_STYLES.map((s) => fontOf(kit.fonts, s.key)).filter((f): f is string => !!f))] : [];
  let ratio = 1;
  const ready = Promise.all([
    ...fonts.map((f) => loadFont(f).then(() => Promise.all(fontWeights(f).filter((w) => w >= 400).map((w) => document.fonts.load(`${w} 24px "${f}"`)))).catch(() => undefined)),
    parts.details && kit.logoUrl ? logoRatio(kit.logoUrl).then((r) => (ratio = r)) : undefined,
  ]);
  await Promise.race([ready, new Promise((r) => setTimeout(r, 3000))]);
  const st = useEditor.getState();
  let doc = st.doc;
  let changed = 0;
  let missing: string[] = [];
  if (parts.details) {
    const r = applyBrand(doc, kit, ratio);
    if (r.changed) doc = r.doc;
    changed += r.changed;
    missing = r.missing.map((m) => m.replace("brand.", ""));
  }
  if (parts.fonts) {
    const r = withFonts(doc, kit);
    doc = r.doc;
    changed += r.changed;
  }
  if (parts.colors) {
    const next = paintPages(doc, kit.colors, doc.pages.map((_, i) => i), st.pageIndex, false);
    if (next) {
      doc = next;
      changed++;
    }
  }
  if (doc !== st.doc) st.commitDoc(() => doc);
  return { changed, missing };
}

/** Width / height of a picture; 1 when it can't be read. */
export async function logoRatio(url: string): Promise<number> {
  try {
    const { w, h } = imageSize(await loadImage(url));
    return w > 0 && h > 0 ? w / h : 1;
  } catch {
    return 1;
  }
}

/* ---------- new text in the brand's style ---------- */

/** A text in one of the kit's text styles and in a brand colour that can be read on this page. */
export function brandText(kit: BrandKit, key: FontStyleKey, text: string): TextElement {
  const { doc, pageIndex } = useEditor.getState();
  const s = FONT_STYLES.find((x) => x.key === key)!;
  const base = Math.min(doc.width, doc.height);
  const font = [fontOf(kit.fonts, key), "Poppins", "Mukta"].find((f) => f && canWrite(f, text)) ?? "Mukta";
  const bg = doc.pages[pageIndex].background;
  const under = bg.type === "solid" ? [bg.color] : bg.type === "image" ? [] : bg.stops.map((x) => x.color);
  const color = (["title", "heading", "subtitle"].includes(key) && under.length && kit.colors.find((c) => under.every((u) => contrast(c, u) >= 4))) || inkFor(doc, pageIndex);
  const lines = Math.max(1, Math.ceil((text.length * s.size * base * 0.55) / (doc.width * 0.8)));
  return textEl(doc, "body", {
    text, name: s.label, fontFamily: font, fontWeight: nearestWeight(font, s.weight), fontSize: base * s.size, height: base * s.size * 1.25 * lines,
    italic: key === "quote" || undefined, fill: { type: "solid", color },
  });
}
