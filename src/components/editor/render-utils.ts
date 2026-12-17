"use client";
import Konva from "konva";
import { useEffect, useState } from "react";
import { gradientLine } from "@/lib/design/svg";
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

export function useImage(src: string | undefined | null): HTMLImageElement | null {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let alive = true;
    setImg(null);
    if (!src) return;
    loadImage(src).then((i) => alive && setImg(i)).catch(() => alive && setImg(null));
    return () => {
      alive = false;
    };
  }, [src]);
  return img;
}

export const iconUrl = (name: string, color: string) => `/api/icons/svg?name=${encodeURIComponent(name)}&color=${encodeURIComponent(color)}`;

/** Source crop (px) so an image covers a w×h box, honouring an optional fractional crop. */
export function cropFor(img: HTMLImageElement, w: number, h: number, crop?: { x: number; y: number; width: number; height: number }) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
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
