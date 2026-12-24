import type { Fill, TextElement } from "./types";

/**
 * Text effects (neon, hollow, echo…) and curved text. Pure maths shared by the editor canvas (Konva) and
 * the SVG previews, so both draw the same thing. Sizes are relative to the font size, so they scale with it.
 */

export const TEXT_EFFECTS = [
  { key: "lift", label: "Lift", amount: 50 },
  { key: "outline", label: "Outline", amount: 50, color: "#FFFFFF" },
  { key: "hollow", label: "Hollow", amount: 40 },
  { key: "splice", label: "Splice", amount: 40, color: "#FFB627" },
  { key: "echo", label: "Echo", amount: 50 },
  { key: "glitch", label: "Glitch", amount: 40 },
  { key: "neon", label: "Neon", amount: 60 },
] as const;
export type TextEffectKey = (typeof TEXT_EFFECTS)[number]["key"];

export type TextLayer = {
  dx: number;
  dy: number;
  /** null = no inside colour (outline only) */
  fill: Fill | null;
  opacity: number;
  stroke?: { color: string; width: number };
  shadow?: { color: string; blur: number; offsetX: number; offsetY: number };
};

/* ---------- colours ---------- */

const rgb = (c: string): [number, number, number] | null => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
/** `a` mixed with `b`: t = 0 gives a, 1 gives b. Colours that aren't hex pick the nearer one. */
function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  if (!x || !y) return t < 0.5 ? a : b;
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
export const mainColor = (fill: Fill) => (fill.type === "solid" ? fill.color : fill.stops[0].color);

/** Colour of a fill at a point of a w×h box (curved text gives every letter one flat colour from its gradient). */
export function colorAt(fill: Fill, x: number, y: number, w: number, h: number): string {
  if (fill.type === "solid") return fill.color;
  let t: number;
  if (fill.type === "radial") t = Math.hypot(x - w / 2, y - h / 2) / (Math.max(w, h) / 2);
  else {
    const a = ((fill.angle - 90) * Math.PI) / 180;
    const len = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
    t = 0.5 + ((x - w / 2) * Math.cos(a) + (y - h / 2) * Math.sin(a)) / (len || 1);
  }
  const stops = [...fill.stops].sort((p, q) => p.offset - q.offset);
  if (t <= stops[0].offset) return stops[0].color;
  for (let i = 1; i < stops.length; i++) {
    const p = stops[i - 1], q = stops[i];
    if (t <= q.offset) return mix(p.color, q.color, (t - p.offset) / (q.offset - p.offset || 1));
  }
  return stops[stops.length - 1].color;
}

/* ---------- effects ---------- */

/** The copies of the text to draw, bottom first. Plain text gives one layer with its own fill, border and shadow. */
export function textLayers(el: Pick<TextElement, "effect" | "fill" | "stroke" | "shadow">, size: number): TextLayer[] {
  const plain: TextLayer = { dx: 0, dy: 0, fill: el.fill, opacity: 1, stroke: el.stroke && el.stroke.width > 0 ? el.stroke : undefined };
  const base = mainColor(el.fill);
  const e = el.effect;
  const a = (e?.amount ?? 50) / 100;
  let layers: TextLayer[] = [plain];
  switch (e?.type) {
    case "lift":
      layers = [{ ...plain, shadow: { color: `rgba(0,0,0,${(0.25 + a * 0.45).toFixed(2)})`, blur: size * (0.1 + a * 0.3), offsetX: 0, offsetY: size * (0.03 + a * 0.06) } }];
      break;
    case "outline":
      layers = [{ ...plain, stroke: { color: e.color ?? "#FFFFFF", width: size * (0.03 + a * 0.22) } }];
      break;
    case "hollow":
      layers = [{ ...plain, fill: null, stroke: { color: e.color ?? base, width: size * (0.012 + a * 0.06) } }];
      break;
    case "splice": {
      const d = size * (0.02 + a * 0.1);
      layers = [{ ...plain, dx: d, dy: d, fill: { type: "solid", color: e.color ?? "#FFB627" }, stroke: undefined }, { ...plain, fill: null, stroke: { color: base, width: size * 0.03 } }];
      break;
    }
    case "echo": {
      const d = size * (0.02 + a * 0.12);
      const c: Fill = { type: "solid", color: e.color ?? base };
      layers = [{ ...plain, dx: -2 * d, dy: 2 * d, fill: c, opacity: 0.22, stroke: undefined }, { ...plain, dx: -d, dy: d, fill: c, opacity: 0.45, stroke: undefined }, plain];
      break;
    }
    case "glitch": {
      const d = size * (0.01 + a * 0.07);
      layers = [{ ...plain, dx: -d, dy: -d * 0.4, fill: { type: "solid", color: "#00E5FF" }, stroke: undefined }, { ...plain, dx: d, dy: d * 0.4, fill: { type: "solid", color: "#FF2D78" }, stroke: undefined }, plain];
      break;
    }
    case "neon": {
      const c = e.color ?? base;
      const glow = (blur: number): TextLayer => ({ ...plain, fill: { type: "solid", color: c }, stroke: undefined, shadow: { color: c, blur: size * blur, offsetX: 0, offsetY: 0 } });
      layers = [glow(0.35 + a * 0.9), glow(0.15 + a * 0.35), { ...plain, fill: { type: "solid", color: mix(c, "#FFFFFF", 0.82) }, stroke: undefined }];
      break;
    }
  }
  // the element's own shadow goes under everything
  if (el.shadow) layers = layers[0].shadow ? [{ ...layers[0], shadow: el.shadow }, ...layers] : [{ ...layers[0], shadow: el.shadow }, ...layers.slice(1)];
  return layers;
}

/* ---------- curved text ---------- */

// signs that glue two letters together (Hindi, Bengali, Gurmukhi and Gujarati): क् + ष = क्ष
const JOINER = /[\u094D\u09CD\u0A4D\u0ACD]\u200D?$/;
let segmenter: Intl.Segmenter | null | undefined;

/** Splits text into letters as people see them, so Hindi signs and joined letters are never torn apart. */
export function letters(text: string): string[] {
  segmenter ??= typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("hi", { granularity: "grapheme" }) : null;
  const raw = segmenter ? [...segmenter.segment(text)].map((s) => s.segment) : (text.match(/\P{M}\p{M}*/gu) ?? []);
  const out: string[] = [];
  for (const ch of raw) {
    if (out.length && JOINER.test(out[out.length - 1]) && ch.trim()) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

export const shownText = (el: Pick<TextElement, "text" | "uppercase">) => (el.uppercase ? el.text.toUpperCase() : el.text);
export const isCurved = (el: Pick<TextElement, "curve" | "text">) => !!el.curve && !!el.text.trim();

/** One letter: its centre (from the middle of the curved text), angle in radians and width. Draw it with the baseline at +BASELINE × size. */
export type CurvedLetter = { ch: string; x: number; y: number; angle: number; w: number };
export const BASELINE = 0.34;
const HALF_HEIGHT = 0.66; // room above and below for tall letters and Hindi signs

/**
 * Lays the text (as one line) on a circle. `curve` is −100…100: 100 = a full circle, positive bends up like a
 * rainbow, negative bends down like a smile. `measure` gives the width of a string at this size.
 */
export function curveLayout(el: Pick<TextElement, "text" | "uppercase" | "curve" | "letterSpacing">, size: number, measure: (s: string) => number): { letters: CurvedLetter[]; width: number; height: number } {
  const text = shownText(el).replace(/\s+/g, " ").trim();
  const chars = letters(text);
  const ls = el.letterSpacing ?? 0;
  // start of each letter from the text before it, so kerning is kept
  const starts: number[] = [];
  let before = "";
  chars.forEach((ch, i) => {
    starts.push(measure(before) + ls * i);
    before += ch;
  });
  const total = Math.max(1, measure(text) + ls * Math.max(0, chars.length - 1));
  const sweep = ((el.curve ?? 0) / 100) * Math.PI * 2;
  // at a full circle leave a small gap between the last and first letter
  const r = (total + (Math.abs(el.curve ?? 0) / 100) * size * 0.4) / (sweep || 1e-6);
  const hh = size * HALF_HEIGHT;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const out = chars.map((ch, i): CurvedLetter => {
    const w = (i + 1 < chars.length ? starts[i + 1] - ls : total) - starts[i];
    const angle = (starts[i] + w / 2 - total / 2) / r;
    const x = r * Math.sin(angle), y = r * (1 - Math.cos(angle));
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const [px, py] of [[-w / 2, -hh], [w / 2, -hh], [w / 2, hh], [-w / 2, hh]]) {
      x0 = Math.min(x0, x + px * c - py * s); x1 = Math.max(x1, x + px * c - py * s);
      y0 = Math.min(y0, y + px * s + py * c); y1 = Math.max(y1, y + px * s + py * c);
    }
    return { ch, x, y, angle, w };
  });
  if (!out.length) return { letters: [], width: 1, height: 1 };
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { letters: out.map((l) => ({ ...l, x: l.x - cx, y: l.y - cy })), width: x1 - x0, height: y1 - y0 };
}
