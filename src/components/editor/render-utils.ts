"use client";
import Konva from "konva";
import { useEffect, useState } from "react";
import { gradientLine } from "@/lib/design/svg";
import { photoMatrix, type PhotoFilters } from "@/lib/design/photo-filters";
import { curveLayout, isCurved } from "@/lib/design/text-effects";
import type { DesignDoc, DesignElement, DesignPage, Fill, TextElement } from "@/lib/design/types";

/* ---------- fills ---------- */

/** Konva fill props for a DesignDoc fill inside a w×h box. */
export function fillProps(fill: Fill, w: number, h: number): Record<string, unknown> {
  if (fill.type === "solid") return { fill: fill.color };
  const stops = fill.stops.flatMap((s) => [s.offset, s.color]);
  if (fill.type === "radial") {
    return {
      fillPriority: "radial-gradient",
      fillRadialGradientStartPoint: { x: w / 2, y: h / 2 },
      fillRadialGradientEndPoint: { x: w / 2, y: h / 2 },
      fillRadialGradientStartRadius: 0,
      fillRadialGradientEndRadius: Math.max(w, h) / 2,
      fillRadialGradientColorStops: stops,
    };
  }
  const [x1, y1, x2, y2] = gradientLine(fill.angle, w, h);
  return { fillPriority: "linear-gradient", fillLinearGradientStartPoint: { x: x1, y: y1 }, fillLinearGradientEndPoint: { x: x2, y: y2 }, fillLinearGradientColorStops: stops };
}

export const fillToCss = (fill: Fill): string =>
  fill.type === "solid"
    ? fill.color
    : fill.type === "linear"
      ? `linear-gradient(${fill.angle}deg, ${fill.stops.map((s) => `${s.color} ${s.offset * 100}%`).join(", ")})`
      : `radial-gradient(circle, ${fill.stops.map((s) => `${s.color} ${s.offset * 100}%`).join(", ")})`;

/* ---------- images ---------- */

const cache = new Map<string, Promise<HTMLImageElement>>();

/** Loads (and caches) an image. Everything the editor draws is same-origin or a data: URI, so exports never taint. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = cache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new window.Image();
      if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => {
        cache.delete(src);
        reject(new Error(`Could not load ${src.slice(0, 80)}`));
      };
      img.src = src;
    });
    cache.set(src, p);
  }
  return p;
}

/** A picture the canvas can draw: the image itself, or a smaller copy of a very large one. */
export type DrawableImage = HTMLImageElement | HTMLCanvasElement;

/** Width/height in pixels of a drawable picture. */
export const imageSize = (img: DrawableImage) => ({
  w: (img as HTMLImageElement).naturalWidth || img.width,
  h: (img as HTMLImageElement).naturalHeight || img.height,
});

/**
 * Longest side a picture is kept at while editing. Very large photos (phone camera uploads, Openverse /
 * Wikimedia originals, big Photoshop layers) are shrunk to this once, so phones don't freeze drawing a
 * 6000 px photo on every move. 1.5× the design's longest side (2048–3072 px) keeps downloads sharp.
 */
let capPx = 3072;
export function setImageCap(docLongSide: number) {
  capPx = Math.min(3072, Math.max(2048, Math.round(docLongSide * 1.5)));
}

const shrunk = new Map<string, Promise<DrawableImage>>();
export function loadDrawable(src: string): Promise<DrawableImage> {
  const key = `${capPx}|${src}`;
  let p = shrunk.get(key);
  if (!p) {
    const cap = capPx;
    p = loadImage(src).then((img) => {
      const { w, h } = imageSize(img);
      const long = Math.max(w, h);
      if (!long || long <= cap) return img;
      const k = cap / long;
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * k));
      c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext("2d");
      if (!g) return img;
      g.imageSmoothingQuality = "high";
      g.drawImage(img, 0, 0, c.width, c.height);
      cache.delete(src); // let the browser free the full-size original
      return c;
    });
    p.catch(() => shrunk.delete(key));
    shrunk.set(key, p);
  }
  return p;
}

/** A copy of `img` with every visible pixel painted `color` (transparency kept). Cached per picture and colour. */
const tints = new WeakMap<DrawableImage, Map<string, HTMLCanvasElement>>();
export function tintImage(img: DrawableImage, color: string): DrawableImage {
  let m = tints.get(img);
  if (!m) tints.set(img, (m = new Map()));
  const hit = m.get(color);
  if (hit) return hit;
  const { w, h } = imageSize(img);
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext("2d");
  if (!g) return img;
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  if (m.size > 8) m.clear(); // dragging through the colour picker makes many; keep only recent ones
  m.set(color, c);
  return c;
}

/**
 * A copy of `img` with a photo look applied (brightness, contrast, warmth… everything but blur). `maxSide` keeps it
 * small while a slider is being dragged. The last few results per picture are kept, so undo and play are instant.
 */
const looks = new WeakMap<DrawableImage, Map<string, HTMLCanvasElement>>();
export function filterImage(img: DrawableImage, f: PhotoFilters | undefined, maxSide = Infinity): DrawableImage {
  const m = photoMatrix(f);
  const { w, h } = imageSize(img);
  if (!m || !w || !h) return img;
  const k = Math.min(1, maxSide / Math.max(w, h));
  const key = `${k < 1 ? maxSide : "full"}|${m.join()}`;
  let done = looks.get(img);
  if (!done) looks.set(img, (done = new Map()));
  const hit = done.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return img;
  try {
    g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height);
    const d = px.data; // clamps to 0…255 by itself
    const [a, b, e, o1, a2, b2, e2, o2, a3, b3, e3, o3] = m;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2];
      d[i] = a * R + b * G + e * B + o1 * 255;
      d[i + 1] = a2 * R + b2 * G + e2 * B + o2 * 255;
      d[i + 2] = a3 * R + b3 * G + e3 * B + o3 * 255;
    }
    g.putImageData(px, 0, 0);
  } catch {
    return img; // a picture from another site can't be read
  }
  if (done.size >= 3) done.delete(done.keys().next().value as string);
  done.set(key, c);
  return c;
}

/**
 * The single colour of a flat picture (a plain box, badge or silhouette), or null for a photo / anything
 * with several colours. Looks at a small copy, so it is quick.
 */
export function flatColor(img: DrawableImage): string | null {
  const { w, h } = imageSize(img);
  if (!w || !h) return null;
  const k = Math.min(1, 64 / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  try {
    g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, r = 0, gg = 0, b = 0;
    const px: number[] = [];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue; // edges / see-through pixels
      n++;
      r += d[i]; gg += d[i + 1]; b += d[i + 2];
      px.push(i);
    }
    if (n < 4) return null;
    r /= n; gg /= n; b /= n;
    let off = 0;
    for (const i of px) if (Math.abs(d[i] - r) + Math.abs(d[i + 1] - gg) + Math.abs(d[i + 2] - b) > 36) off++;
    if (off / n > 0.03) return null; // more than 3% of pixels are another colour
    const hex = (v: number) => Math.round(v).toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(gg)}${hex(b)}`;
  } catch {
    return null; // a picture from another site can't be read
  }
}

export function useImage(src: string | undefined | null): DrawableImage | null {
  const [img, setImg] = useState<DrawableImage | null>(null);
  useEffect(() => {
    let alive = true;
    setImg(null);
    if (!src) return;
    loadDrawable(src).then((i) => alive && setImg(i)).catch(() => alive && setImg(null));
    return () => {
      alive = false;
    };
  }, [src]);
  return img;
}

export const iconUrl = (name: string, color: string) => `/api/icons/svg?name=${encodeURIComponent(name)}&color=${encodeURIComponent(color)}`;

/** Source crop (px) so an image covers a w×h box, honouring an optional fractional crop. */
export function cropFor(img: DrawableImage, w: number, h: number, crop?: { x: number; y: number; width: number; height: number }) {
  const { w: iw, h: ih } = imageSize(img);
  if (crop) return { x: crop.x * iw, y: crop.y * ih, width: crop.width * iw, height: crop.height * ih };
  const boxR = w / h;
  const imgR = iw / ih;
  if (imgR > boxR) {
    const cw = ih * boxR;
    return { x: (iw - cw) / 2, y: 0, width: cw, height: ih };
  }
  const ch = iw / boxR;
  return { x: 0, y: (ih - ch) / 2, width: iw, height: ch };
}

/* ---------- text ---------- */

let measurer: Konva.Text | null = null;
function measure(el: TextElement, fontSize: number) {
  measurer ??= new Konva.Text({});
  measurer.setAttrs({
    text: el.uppercase ? el.text.toUpperCase() : el.text,
    width: el.width,
    fontFamily: fontStack(el.fontFamily),
    fontSize,
    fontStyle: fontStyle(el),
    lineHeight: el.lineHeight,
    letterSpacing: el.letterSpacing,
    wrap: "word",
  });
  const lines = measurer.textArr;
  const widest = Math.max(0, ...lines.map((l) => l.width));
  return { height: lines.length * fontSize * el.lineHeight, widest, lines: lines.length };
}

/** Largest font size ≤ el.fontSize at which the text fits its box (real canvas metrics). */
export function fitText(el: TextElement): number {
  let size = el.fontSize;
  for (let i = 0; i < 40 && size > 4; i++) {
    const m = measure(el, size);
    // a single word wider than the box also needs shrinking
    const words = (el.uppercase ? el.text.toUpperCase() : el.text).split(/\s+/).filter(Boolean);
    const longest = Math.max(0, ...words.map((w) => measurer!.measureSize(w).width + el.letterSpacing * w.length));
    if (m.height <= el.height + 0.5 && longest <= el.width * 1.01) break;
    size *= 0.94;
  }
  return Math.max(4, size);
}

export function textBlockHeight(el: TextElement, fontSize: number) {
  return measure(el, fontSize).height;
}
export const textLineCount = (el: TextElement) => measure(el, el.fontSize).lines;

/** Measures plain strings for curved text. */
let ruler: CanvasRenderingContext2D | null = null;
function widthOf(el: TextElement, size: number) {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (ruler) ruler.font = `${fontStyle(el)} ${size}px ${fontStack(el.fontFamily)}`;
  return (s: string) => (s && ruler ? ruler.measureText(s).width : 0);
}

/** Curved text ready to draw. With "shrink to fit" on, it is made smaller when it would leave its box. */
export function curvedText(el: TextElement) {
  let size = el.fontSize;
  let arc = curveLayout(el, size, widthOf(el, size));
  if (el.autoFit) {
    const k = Math.min(1, el.width / arc.width, el.height / arc.height);
    if (k < 0.99) {
      size *= k;
      arc = curveLayout({ ...el, letterSpacing: el.letterSpacing * k }, size, widthOf(el, size));
    }
  }
  return { ...arc, size };
}

/** Changes after which a text may need a taller or lower box. */
const REFLOWS = ["text", "fontFamily", "fontSize", "fontWeight", "italic", "uppercase", "lineHeight", "letterSpacing", "autoFit"] as const;

/** `patch`, plus the height that fits the lines: a box that was as tall as its text stays so, a taller one only grows. */
function withLinesBox(el: TextElement, patch: Partial<TextElement>): Partial<TextElement> {
  const next = { ...el, ...patch };
  if (next.autoFit || "height" in patch || !REFLOWS.some((k) => k in patch && patch[k] !== el[k])) return patch;
  const before = textBlockHeight(el, el.fontSize), need = textBlockHeight(next, next.fontSize);
  const hugs = !el.autoFit && Math.abs(el.height - before) <= Math.max(2, el.fontSize * 0.15);
  const h = Math.round((hugs ? need : Math.max(el.height, need)) * 100) / 100;
  const d = h - el.height;
  if (Math.abs(d) < 0.5) return patch;
  // text at the top grows down, in the middle to both sides, at the bottom up (along the text's own angle)
  const up = d * (next.verticalAlign === "middle" ? 0.5 : next.verticalAlign === "bottom" ? 1 : 0);
  const a = (next.rotation * Math.PI) / 180;
  return { ...patch, height: h, x: next.x + up * Math.sin(a), y: next.y - up * Math.cos(a) };
}

/** `patch`, plus the box that fits the result. For curved text the middle of the text stays where it is. */
export function withTextBox(el: TextElement, patch: Partial<TextElement>): Partial<TextElement> {
  const next = { ...el, ...patch };
  const was = isCurved(el);
  let w: number, h: number;
  if (isCurved(next)) {
    const arc = curveLayout(next, next.fontSize, widthOf(next, next.fontSize));
    w = arc.width;
    h = arc.height;
  } else if (was) {
    // straight again: one line per paragraph
    const m = widthOf(next, next.fontSize);
    const lines = (next.uppercase ? next.text.toUpperCase() : next.text).split("\n");
    w = Math.max(...lines.map((l) => m(l) + next.letterSpacing * l.length)) * 1.02 + 2;
    h = lines.length * next.fontSize * next.lineHeight;
  } else return withLinesBox(el, patch);
  w = Math.max(4, Math.round(w * 10) / 10);
  h = Math.max(4, Math.round(h * 10) / 10);
  const a = (el.rotation * Math.PI) / 180;
  const dx = (el.width - w) / 2, dy = (el.height - h) / 2;
  return { ...patch, width: w, height: h, x: el.x + dx * Math.cos(a) - dy * Math.sin(a), y: el.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

export const fontStack = (family: string) => `"${family}", "Noto Sans Devanagari", sans-serif`;
export const fontStyle = (el: Pick<TextElement, "italic" | "fontWeight">) => `${el.italic ? "italic " : ""}${el.fontWeight ?? 400}`;

/* ---------- animation ---------- */

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeBack = (p: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};

export type AnimState = { opacity: number; dx: number; dy: number; scale: number; rotation: number };
const IDENT: AnimState = { opacity: 1, dx: 0, dy: 0, scale: 1, rotation: 0 };

export function animState(el: DesignElement, t: number | null): AnimState {
  const a = el.animation;
  if (t == null || !a || a.type === "none") return IDENT;
  const raw = (t - a.delayMs) / a.durationMs;
  const p = Math.max(0, Math.min(1, raw));
  const e = easeOut(p);
  switch (a.type) {
    case "fade":
      return { ...IDENT, opacity: e };
    case "slide-up":
      return { ...IDENT, opacity: e, dy: (1 - e) * Math.max(40, el.height * 0.4) };
    case "slide-left":
      return { ...IDENT, opacity: e, dx: (1 - e) * Math.max(60, el.width * 0.3) };
    case "zoom":
      return { ...IDENT, opacity: e, scale: 0.6 + 0.4 * e };
    case "pop":
      return { ...IDENT, opacity: p > 0 ? 1 : 0, scale: p <= 0 ? 0.01 : Math.max(0.01, easeBack(p)) };
    case "spin":
      return { ...IDENT, opacity: e, rotation: (1 - e) * -120, scale: 0.7 + 0.3 * e };
    default:
      return IDENT;
  }
}

export const hasAnimations = (doc: DesignDoc) => doc.pages.some((p) => p.elements.some((e) => (e.animation && e.animation.type !== "none") || (e.type === "image" && !!e.lottie)));

export function docDuration(doc: DesignDoc): number {
  if (doc.durationMs) return doc.durationMs;
  let end = 0;
  for (const p of doc.pages) for (const e of p.elements) if (e.animation && e.animation.type !== "none") end = Math.max(end, e.animation.delayMs + e.animation.durationMs);
  return Math.max(3000, end + 1500);
}

/* ---------- preloading (before export) ---------- */

export async function preloadPage(page: DesignPage) {
  const srcs: string[] = [];
  if (page.background.type === "image") srcs.push(page.background.src);
  const fonts = new Set<string>();
  for (const el of page.elements) {
    if (el.hidden) continue;
    if (el.type === "image") srcs.push(el.src);
    if (el.type === "icon") srcs.push(iconUrl(el.icon, el.color));
    if (el.type === "text") fonts.add(`${el.italic ? "italic " : ""}${el.fontWeight} 32px "${el.fontFamily}"`);
  }
  await Promise.allSettled([...srcs.map(loadImage), ...[...fonts].map((f) => document.fonts.load(f))]);
}

export const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
