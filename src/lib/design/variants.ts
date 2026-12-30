import type { Background, DesignDoc, DesignElement, Fill, TextElement } from "./types";
import { FONTS } from "./fonts";

/**
 * Template variant engine: turns one master design into many templates.
 *  - colourways: the design's main colour family is turned around the colour wheel (in OKLCH, so lightness
 *    and contrast stay the same) until it lands on the chosen hue. Accents of a clearly different colour
 *    (gold on maroon, say) keep their colour. Greys, black, white and photos are left alone.
 *  - sizes: the composition is scaled and centred, the background stretches and edge strips stay on their edges.
 *  - languages: text is swapped for translations (made on the server by ai.ts) and moved to a font
 *    that has the script, with "fit text" on so longer words shrink to the box.
 * Pure functions, shared by the admin screen (previews) and the server (creating templates).
 */

/** Bump when the recolour/resize rules change, so cached previews are refreshed. */
export const VARIANT_ENGINE_VERSION = 5;

// ── Colourways ─────────────────────────────────────────────────────────────
export const COLOURWAYS = [
  { key: "ruby", name: "Ruby red", hue: 22, swatch: "#C2263F" },
  { key: "saffron", name: "Saffron", hue: 50, swatch: "#F2731D" },
  { key: "gold", name: "Marigold", hue: 80, swatch: "#E8A91C" },
  { key: "emerald", name: "Emerald", hue: 155, swatch: "#13976B" },
  { key: "teal", name: "Teal", hue: 195, swatch: "#0E8F99" },
  { key: "ocean", name: "Royal blue", hue: 255, swatch: "#2563D9" },
  { key: "indigo", name: "Indigo", hue: 280, swatch: "#4B3BD1" },
  { key: "plum", name: "Purple", hue: 310, swatch: "#8A2BB5" },
  { key: "rose", name: "Rani pink", hue: 355, swatch: "#D6247A" },
] as const;
export type ColourwayKey = (typeof COLOURWAYS)[number]["key"];
export const COLOURWAY_MAP = Object.fromEntries(COLOURWAYS.map((c) => [c.key, c])) as Record<ColourwayKey, (typeof COLOURWAYS)[number]>;
export const isColourway = (k: string): k is ColourwayKey => k in COLOURWAY_MAP;

/** A colourway this close (in degrees) to the master's own colour adds nothing. */
export const SAME_HUE_DEGREES = 25;

export type RGBA = { r: number; g: number; b: number; a: number }; // r,g,b 0..1

export function parseColor(c: string): RGBA | null {
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f]{3,8})$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(s);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a };
  }
  return null;
}

export function formatColor({ r, g, b, a }: RGBA, original: string): string {
  const to = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  if (original.trim().toLowerCase().startsWith("rgb")) return a < 1 ? `rgba(${to(r)}, ${to(g)}, ${to(b)}, ${Math.round(a * 1000) / 1000})` : `rgb(${to(r)}, ${to(g)}, ${to(b)})`;
  const hex = (v: number) => to(v).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}${a < 1 ? hex(a) : ""}`.toUpperCase();
}

const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** sRGB → OKLCH (L 0..1, C ~0..0.37, h degrees). */
export function toOklch({ r, g, b }: RGBA) {
  const [lr, lg, lb] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

export function fromOklch(L: number, C: number, h: number): [number, number, number] {
  const A = C * Math.cos((h * Math.PI) / 180);
  const B = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** Colours below this chroma are treated as neutral (white, cream, greys, black) and never change. */
const NEUTRAL_C = 0.012;

/** Colours further than this from the main hue are accents and keep their colour. */
const FAMILY_DEGREES = 60;

/**
 * Turns one colour around the wheel by `shift` degrees, keeping its lightness; chroma is reduced only if
 * the new hue can't show it. With `family`, only colours within FAMILY_DEGREES of that hue move.
 */
export function rotateColor(c: string, shift: number, family?: number): string {
  const rgba = parseColor(c);
  if (!rgba) return c;
  const { L, C, h } = toOklch(rgba);
  if (C < NEUTRAL_C) return c;
  if (family !== undefined && hueDistance(h, family) > FAMILY_DEGREES) return c;
  const nh = (h + shift + 360) % 360;
  let chroma = C;
  let rgb = fromOklch(L, chroma, nh);
  for (let i = 0; i < 30 && rgb.some((v) => v < -0.001 || v > 1.001); i++) {
    chroma *= 0.92;
    rgb = fromOklch(L, chroma, nh);
  }
  return formatColor({ r: rgb[0], g: rgb[1], b: rgb[2], a: rgba.a }, c);
}

export function mapFill<T extends Fill | Background>(fill: T, fn: (c: string) => string): T {
  if (fill.type === "solid") return { ...fill, color: fn(fill.color) };
  if (fill.type === "linear" || fill.type === "radial") return { ...fill, stops: fill.stops.map((s) => ({ ...s, color: fn(s.color) })) };
  if (fill.type === "image") return fill.overlay ? { ...fill, overlay: fn(fill.overlay) } : fill;
  return fill;
}

/** Applies `fn` to every colour in the design (fills, gradients, strokes, shadows, icons, text boxes). Photos and QR codes keep their colours. */
export function mapColors(doc: DesignDoc, fn: (c: string) => string): DesignDoc {
  return {
    ...doc,
    pages: doc.pages.map((p) => ({
      ...p,
      background: mapFill(p.background, fn),
      elements: p.elements.map((el) => {
        const next: Record<string, unknown> = { ...el };
        if (el.stroke) next.stroke = { ...el.stroke, color: fn(el.stroke.color) };
        if (el.shadow) next.shadow = { ...el.shadow, color: fn(el.shadow.color) };
        if (el.type === "text") {
          next.fill = mapFill(el.fill, fn);
          if (el.background) next.background = { ...el.background, color: fn(el.background.color) };
          if (el.effect?.color) next.effect = { ...el.effect, color: fn(el.effect.color) };
        } else if (el.type === "shape") next.fill = mapFill(el.fill, fn);
        else if (el.type === "icon") next.color = fn(el.color);
        else if (el.type === "image" && el.tint) next.tint = fn(el.tint);
        return next as DesignElement;
      }),
    })),
  };
}

/**
 * The design's main hue: the colour family (hues within FAMILY_DEGREES of each other) that covers the most of
 * the canvas, weighted by area and how colourful it is. Null for a design that is all black/white/grey.
 */
export function dominantHue(doc: DesignDoc): number | null {
  const samples: { h: number; w: number }[] = [];
  const add = (c: string, weight: number) => {
    const rgba = parseColor(c);
    if (!rgba) return;
    const { C, h } = toOklch(rgba);
    if (C < NEUTRAL_C) return;
    samples.push({ h, w: weight * C * rgba.a });
  };
  const fillColors = (f: Fill | Background) => (f.type === "solid" ? [f.color] : f.type === "image" ? (f.overlay ? [f.overlay] : []) : f.stops.map((s) => s.color));
  const page = doc.pages[0];
  const area = doc.width * doc.height;
  for (const c of fillColors(page.background)) add(c, area);
  for (const el of page.elements) {
    if (el.hidden) continue;
    const a = Math.min(area, el.width * el.height) * el.opacity;
    if (el.type === "shape") for (const c of fillColors(el.fill)) add(c, a);
    else if (el.type === "text") for (const c of fillColors(el.fill)) add(c, a * 0.25);
    else if (el.type === "icon") add(el.color, a * 0.5);
    else if (el.type === "image" && el.tint) add(el.tint, a);
  }
  if (!samples.length) return null;
  // the heaviest family, then its weighted mean hue
  let best = samples[0].h;
  let bestW = -1;
  for (const s of samples) {
    const w = samples.reduce((sum, o) => (hueDistance(o.h, s.h) <= FAMILY_DEGREES ? sum + o.w : sum), 0);
    if (w > bestW) (bestW = w), (best = s.h);
  }
  let x = 0;
  let y = 0;
  for (const o of samples)
    if (hueDistance(o.h, best) <= FAMILY_DEGREES) {
      x += Math.cos((o.h * Math.PI) / 180) * o.w;
      y += Math.sin((o.h * Math.PI) / 180) * o.w;
    }
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export const hueDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

export function recolorDoc(doc: DesignDoc, target: ColourwayKey): DesignDoc {
  const from = dominantHue(doc);
  if (from === null) return doc;
  const shift = COLOURWAY_MAP[target].hue - from;
  return mapColors(doc, (c) => rotateColor(c, shift, from));
}

/** Colourways that would look different from the master (not almost the same colour). */
export function usefulColourways(doc: DesignDoc) {
  const h = dominantHue(doc);
  if (h === null) return [];
  return COLOURWAYS.filter((c) => hueDistance(c.hue, h) >= SAME_HUE_DEGREES);
}

// ── Sizes ──────────────────────────────────────────────────────────────────
/** An element this close to an edge (fraction of the canvas) stays pinned to that edge. */
const EDGE = 0.07;
/** An element that starts and ends within this fraction of both edges is a frame or border. */
const FRAME = 0.15;

/**
 * Re-lays a design out for another size while keeping its composition: the middle content is scaled as one
 * group and centred; the background, full-width/height parts and frames stretch; things near an edge or a corner
 * (business-details strips, corner ornaments) stay pinned to that edge. Nothing is distorted.
 */
export function relayoutDoc(doc: DesignDoc, width: number, height: number): DesignDoc {
  if (doc.width === width && doc.height === height) return doc;
  const { width: w0, height: h0 } = doc;
  const sx = width / w0;
  const sy = height / h0;
  const s = Math.min(sx, sy);
  const ox = (width - w0 * s) / 2;
  const oy = (height - h0 * s) / 2;

  const place = (start: number, size: number, full: number, newFull: number, k: number, off: number, wide: boolean) => {
    if (wide) return { pos: start * (newFull / full), len: size * (newFull / full) };
    // frames and borders (spanning nearly edge to edge) stretch and keep their margins
    const endGap = full - start - size;
    if (start <= full * FRAME && endGap <= full * FRAME) return { pos: start * k, len: Math.max(1, newFull - (start + endGap) * k) };
    const len = size * k;
    const nearStart = start <= full * EDGE;
    const nearEnd = start + size >= full * (1 - EDGE);
    if (nearStart && !nearEnd) return { pos: start * k, len };
    if (nearEnd && !nearStart) return { pos: newFull - (full - start - size) * k - len, len };
    return { pos: off + start * k, len };
  };

  const pages = doc.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      const wide = el.width >= w0 * 0.95;
      const tall = el.height >= h0 * 0.95;
      const X = place(el.x, el.width, w0, width, s, ox, wide);
      const Y = place(el.y, el.height, h0, height, s, oy, tall);
      const next: Record<string, unknown> = { ...el, x: X.pos, y: Y.pos, width: X.len, height: Y.len };
      if (el.type === "text") {
        next.fontSize = Math.max(4, el.fontSize * s);
        next.letterSpacing = el.letterSpacing * s;
        if (el.background) next.background = { ...el.background, padding: el.background.padding * s, radius: el.background.radius * s };
      }
      if ("cornerRadius" in el && typeof el.cornerRadius === "number") next.cornerRadius = el.cornerRadius * s;
      if (el.stroke) next.stroke = { ...el.stroke, width: el.stroke.width * s };
      if (el.shadow) next.shadow = { ...el.shadow, blur: el.shadow.blur * s, offsetX: el.shadow.offsetX * s, offsetY: el.shadow.offsetY * s };
      return next as DesignElement;
    }),
  }));
  return { ...doc, width: Math.round(width), height: Math.round(height), pages };
}

// ── Languages ──────────────────────────────────────────────────────────────
export const VARIANT_LANGUAGES = [
  { code: "en", name: "English", native: "English", script: "latin" },
  { code: "hi", name: "Hindi", native: "हिन्दी", script: "devanagari" },
  { code: "mr", name: "Marathi", native: "मराठी", script: "devanagari" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી", script: "gujarati" },
  { code: "ta", name: "Tamil", native: "தமிழ்", script: "tamil" },
  { code: "bn", name: "Bengali", native: "বাংলা", script: "bengali" },
] as const;
export type VariantLang = (typeof VARIANT_LANGUAGES)[number]["code"];
export const isVariantLang = (c: string): c is VariantLang => VARIANT_LANGUAGES.some((l) => l.code === c);
export const langName = (c: string) => VARIANT_LANGUAGES.find((l) => l.code === c)?.name ?? c;

/** Font to use per script: [headline/decorative font, body font]. */
const SCRIPT_FONTS: Record<string, [string, string]> = {
  latin: ["Bricolage Grotesque", "Poppins"],
  devanagari: ["Rozha One", "Mukta"],
  gujarati: ["Baloo Bhai 2", "Noto Sans Gujarati"],
  tamil: ["Baloo Thambi 2", "Noto Sans Tamil"],
  bengali: ["Baloo Da 2", "Noto Sans Bengali"],
};

/** Phone numbers, emails, links and handles are never translated. */
const KEEP_ROLES = new Set(["brand.phone", "brand.whatsapp", "brand.website", "brand.email", "brand.social"]);
const hasWords = (t: string) => /\p{L}{2,}/u.test(t);
const looksLikeContact = (t: string) => /@|https?:|www\.|\.(com|in|org|net)\b|^[+\d\s()-]{7,}$/i.test(t.trim());

/** The distinct texts in the design that need translating, in a stable order. */
export function translatableTexts(doc: DesignDoc): string[] {
  const seen = new Set<string>();
  for (const p of doc.pages)
    for (const el of p.elements)
      if (el.type === "text" && !(el.role && KEEP_ROLES.has(el.role)) && hasWords(el.text) && !looksLikeContact(el.text)) seen.add(el.text);
  return [...seen];
}

function scriptFont(el: TextElement, script: string): string {
  const [display, body] = SCRIPT_FONTS[script] ?? SCRIPT_FONTS.latin;
  const cat = FONTS.find((f) => f.family === el.fontFamily)?.category;
  const big = el.fontSize >= 56;
  return cat === "display" || cat === "serif" || cat === "script" || (big && el.fontWeight >= 700) ? display : body;
}

/** Puts translations into the design and moves translated text to a font that has the language's script. */
export function translateDoc(doc: DesignDoc, lang: VariantLang, translations: Record<string, string>): DesignDoc {
  const script = VARIANT_LANGUAGES.find((l) => l.code === lang)?.script ?? "latin";
  return {
    ...doc,
    pages: doc.pages.map((p) => ({
      ...p,
      elements: p.elements.map((el) => {
        if (el.type !== "text") return el;
        const tr = translations[el.text];
        if (!tr || tr === el.text) return el;
        const indic = script !== "latin";
        return {
          ...el,
          text: tr,
          fontFamily: scriptFont(el, script),
          // Indian scripts have no capitals, and letter spacing breaks joined letters
          ...(indic ? { uppercase: false, letterSpacing: 0 } : {}),
          autoFit: true,
        } satisfies TextElement;
      }),
    })),
  };
}

// ── Variant keys and names ─────────────────────────────────────────────────
export type VariantSpec = { colour: ColourwayKey | null; format: string; lang: string };
export const variantKey = (v: VariantSpec) => `${v.colour ?? "original"}|${v.format}|${v.lang}`;

/** Every combination asked for, minus the master itself. */
export function variantSpecs(master: { format: string; lang: string }, colours: (ColourwayKey | null)[], formats: string[], langs: string[]): VariantSpec[] {
  const out: VariantSpec[] = [];
  for (const colour of colours.length ? colours : [null])
    for (const format of formats.length ? formats : [master.format])
      for (const lang of langs.length ? langs : [master.lang])
        if (colour !== null || format !== master.format || lang !== master.lang) out.push({ colour, format, lang });
  return out;
}

/** Builds one variant's design (translations already fetched for `spec.lang` when it differs). */
export function buildVariant(master: DesignDoc, spec: VariantSpec, size: { width: number; height: number }, translations?: Record<string, string>): DesignDoc {
  let doc = master;
  if (translations && isVariantLang(spec.lang)) doc = translateDoc(doc, spec.lang, translations);
  if (spec.colour) doc = recolorDoc(doc, spec.colour);
  return relayoutDoc(doc, size.width, size.height);
}
