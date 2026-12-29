import type { DesignDoc, DesignElement, ImageElement, TextElement } from "@/lib/design/types";
import { isCurved } from "@/lib/design/text-effects";
import { textBlockHeight, textLineCount } from "./render-utils";

/** Sizes and positions of elements: bounds of turned elements, resizing, snapping, aligning. No drawing here. */

export type Box = { x: number; y: number; width: number; height: number };

const r2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** The upright box around an element, also when it is turned (elements turn around their top-left corner). */
export function boundsOf(els: Pick<DesignElement, "x" | "y" | "width" | "height" | "rotation">[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of els) {
    const a = ((e.rotation ?? 0) * Math.PI) / 180;
    const c = Math.cos(a), s = Math.sin(a);
    for (const [px, py] of [[0, 0], [e.width, 0], [0, e.height], [e.width, e.height]]) {
      const x = e.x + px * c - py * s, y = e.y + px * s + py * c;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/* ---------- aligning ---------- */

export type AlignHow = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";

/** How far `box` moves to line up inside `area`. */
export function alignShift(box: Box, area: Box, how: AlignHow): { dx: number; dy: number } {
  switch (how) {
    case "left": return { dx: area.x - box.x, dy: 0 };
    case "hcenter": return { dx: area.x + area.width / 2 - (box.x + box.width / 2), dy: 0 };
    case "right": return { dx: area.x + area.width - (box.x + box.width), dy: 0 };
    case "top": return { dx: 0, dy: area.y - box.y };
    case "vcenter": return { dx: 0, dy: area.y + area.height / 2 - (box.y + box.height / 2) };
    case "bottom": return { dx: 0, dy: area.y + area.height - (box.y + box.height) };
  }
}

/** Elements that belong together (a group) move as one block when aligning or spacing. */
export function blocksOf(els: DesignElement[]): DesignElement[][] {
  const groups = new Map<string, DesignElement[]>();
  for (const e of els) {
    const k = e.groupId ? `g:${e.groupId}` : `e:${e.id}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  return [...groups.values()];
}

/** New positions that line the selection up with the page (as one block) or with each other. */
export function alignPatches(els: DesignElement[], doc: Pick<DesignDoc, "width" | "height">, how: AlignHow, to: "page" | "selection"): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  const area = to === "page" ? { x: 0, y: 0, width: doc.width, height: doc.height } : boundsOf(els);
  for (const block of to === "page" ? [els] : blocksOf(els)) {
    const { dx, dy } = alignShift(boundsOf(block), area, how);
    for (const e of block) out.set(e.id, { x: r2(e.x + dx), y: r2(e.y + dy) });
  }
  return out;
}

/** New positions with the same gap between the blocks (the first and last stay where they are). */
export function spreadPatches(els: DesignElement[], axis: "x" | "y"): Map<string, { x: number; y: number }> {
  const size = axis === "x" ? "width" : "height";
  const blocks = blocksOf(els).map((b) => ({ b, box: boundsOf(b) })).sort((p, q) => p.box[axis] + p.box[size] / 2 - (q.box[axis] + q.box[size] / 2));
  const out = new Map<string, { x: number; y: number }>();
  if (blocks.length < 3) return out;
  const last = blocks[blocks.length - 1].box;
  const gap = (last[axis] + last[size] - blocks[0].box[axis] - blocks.reduce((n, k) => n + k.box[size], 0)) / (blocks.length - 1);
  let at = blocks[0].box[axis];
  for (const { b, box } of blocks) {
    const d = at - box[axis];
    for (const e of b) out.set(e.id, { x: r2(e.x + (axis === "x" ? d : 0)), y: r2(e.y + (axis === "y" ? d : 0)) });
    at += box[size] + gap;
  }
  return out;
}

/* ---------- resizing ---------- */

export const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
export const isCorner = (anchor: string) => CORNERS.includes(anchor);

/** Which handles an element gets. `zoom` = screen pixels per design pixel (small things get fewer handles). */
export function anchorsFor(els: DesignElement[], zoom: number): string[] {
  if (els.length !== 1) return CORNERS;
  const el = els[0];
  // these keep their shape, so they only have corners
  if (el.type === "icon" || (el.type === "image" && (el.qr || el.lottie)) || (el.type === "text" && isCurved(el))) return CORNERS;
  const w = el.width * zoom, h = el.height * zoom;
  if (el.type === "shape" && (el.shape === "line" || Math.min(w, h) < 12)) return w >= h ? ["middle-left", "middle-right"] : ["top-center", "bottom-center"];
  if (el.type === "text") {
    const out = h < 30 ? ["top-left", "bottom-right", "middle-left", "middle-right"] : [...CORNERS, "middle-left", "middle-right"];
    // "shrink to fit" text lives in a box of a chosen height
    return el.autoFit && w >= 60 ? [...out, "top-center", "bottom-center"] : out;
  }
  return [...CORNERS, ...(h >= 46 ? ["middle-left", "middle-right"] : []), ...(w >= 46 ? ["top-center", "bottom-center"] : [])];
}

/** The part of a picture (fractions 0…1) that fills a box of ratio `boxR` without stretching. */
export function coverCrop(iw: number, ih: number, boxR: number) {
  const imgR = iw / ih;
  const width = imgR > boxR ? boxR / imgR : 1;
  const height = imgR > boxR ? 1 : imgR / boxR;
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}

/**
 * Pulling a side of a photo shows more or less of it (it is never stretched). When there is nothing more to
 * show, the photo is made bigger so it still fills the box.
 */
export function cropOnSide(el: ImageElement, w: number, h: number, anchor: string, img: { w: number; h: number }): NonNullable<ImageElement["crop"]> {
  const c = el.crop ?? coverCrop(img.w, img.h, el.width / el.height);
  const wide = anchor === "middle-left" || anchor === "middle-right";
  // one axis at a time: `at`/`size` along the pulled side, `at2`/`size2` across it
  const [at, size, at2, size2] = wide ? [c.x, c.width, c.y, c.height] : [c.y, c.height, c.x, c.width];
  const next = wide ? (w / el.width) * size : (h / el.height) * size;
  // a mirrored photo shows its left side on the right
  const fromEnd = (anchor === "middle-left" || anchor === "top-center") !== !!(wide ? el.flipX : el.flipY);
  let a = at, s = next, a2 = at2, s2 = size2;
  if (next <= 1) a = clamp(fromEnd ? at + size - next : at, 0, 1 - next);
  else {
    a = 0;
    s = 1;
    s2 = size2 / next;
    a2 = clamp(at2 + (size2 - s2) / 2, 0, 1 - s2);
  }
  return wide ? { x: a, y: a2, width: s, height: s2 } : { x: a2, y: a, width: s2, height: s };
}

const scaledShadow = (s: NonNullable<DesignElement["shadow"]>, k: number) => ({ ...s, blur: r2(clamp(s.blur * k, 0, 200)), offsetX: r2(s.offsetX * k), offsetY: r2(s.offsetY * k) });

/** True when the text's box is just as tall as its lines (then it keeps following them). */
export const hugsText = (el: TextElement) => Math.abs(el.height - textBlockHeight(el, el.fontSize)) <= Math.max(2, el.fontSize * 0.15);

/**
 * What changes when an element is resized from `el` (as it was when the gesture began) to w × h.
 * Corners scale everything in proportion; sides reflow text, crop photos and stretch shapes.
 * Position is not included. `together`: part of a bigger selection, so borders and shadows scale too.
 */
export function resizePatch(el: DesignElement, w: number, h: number, anchor: string, opts: { together?: boolean; free?: boolean; img?: { w: number; h: number } | null } = {}): Partial<DesignElement> {
  w = Math.max(1, w);
  h = Math.max(1, h);
  const p: Record<string, unknown> = { width: r2(w), height: r2(h) };
  const even = (isCorner(anchor) && !opts.free) || !!opts.together;
  const k = w / el.width;

  if (el.type === "text") {
    if (even) {
      const letterSpacing = r2(clamp(el.letterSpacing * k, -20, 200));
      let fontSize = Math.floor(clamp(el.fontSize * k, 4, 2000) * 100) / 100;
      if (!el.autoFit && !isCurved(el)) {
        // letters don't scale to the exact pixel: never let a line break in a new place because of that
        const lines = textLineCount(el);
        for (let i = 0; i < 6 && fontSize > 4 && textLineCount({ ...el, width: w, fontSize, letterSpacing }) > lines; i++) fontSize = Math.floor(fontSize * 99.5) / 100;
      }
      Object.assign(p, { fontSize, letterSpacing });
      if (el.background) p.background = { ...el.background, padding: r2(clamp(el.background.padding * k, 0, 200)), radius: r2(el.background.radius * k) };
      if (el.stroke) p.stroke = { ...el.stroke, width: r2(clamp(el.stroke.width * k, 0, 200)) };
      if (el.shadow) p.shadow = scaledShadow(el.shadow, k);
    } else if (!el.autoFit) {
      const need = textBlockHeight({ ...el, width: w }, el.fontSize);
      p.height = r2(hugsText(el) ? need : Math.max(el.height, need));
    }
    return p as Partial<DesignElement>;
  }

  if (even) {
    if ("cornerRadius" in el && el.cornerRadius) p.cornerRadius = r2(el.cornerRadius * k);
    if (opts.together) {
      if (el.stroke) p.stroke = { ...el.stroke, width: r2(clamp(el.stroke.width * k, 0, 200)) };
      if (el.shadow) p.shadow = scaledShadow(el.shadow, k);
    }
  } else if (el.type === "image" && !el.qr && !el.lottie && opts.img?.w && opts.img.h) p.crop = cropOnSide(el, w, h, anchor, opts.img);
  return p as Partial<DesignElement>;
}

/** Smallest size (design pixels) an element can be pulled to. */
export function minSize(el: DesignElement): { w: number; h: number } {
  if (el.type === "text") return { w: Math.max(8, el.fontSize * 0.7), h: 6 };
  return { w: 4, h: 4 };
}

/** The same box with another size; the side or corner opposite the handle stays put (or the middle, with Alt). */
export function withSize(b: Box & { rotation: number }, w: number, h: number, anchor: string, centred: boolean) {
  const fx = centred ? 0.5 : anchor.includes("left") ? 1 : 0;
  const fy = centred ? 0.5 : anchor.includes("top") ? 1 : 0;
  const dx = (b.width - w) * fx, dy = (b.height - h) * fy;
  const c = Math.cos(b.rotation), s = Math.sin(b.rotation);
  return { ...b, x: b.x + dx * c - dy * s, y: b.y + dx * s + dy * c, width: w, height: h };
}

/* ---------- snapping ---------- */

export type SnapLines = { v: number[]; h: number[] };

/** Lines the moving things can stick to: the page's edges and middle, and those of every other element. */
export function snapLines(els: DesignElement[], moving: Set<string>, doc: Pick<DesignDoc, "width" | "height">): SnapLines {
  const v = new Set([0, doc.width / 2, doc.width]);
  const h = new Set([0, doc.height / 2, doc.height]);
  for (const el of els) {
    if (moving.has(el.id) || el.hidden) continue;
    const b = boundsOf([el]);
    for (const x of [b.x, b.x + b.width / 2, b.x + b.width]) v.add(r2(x));
    for (const y of [b.y, b.y + b.height / 2, b.y + b.height]) h.add(r2(y));
  }
  return { v: [...v], h: [...h] };
}

/** The nearest line to any of `edges`, if one is within `reach`. */
export function nearest(edges: number[], lines: number[], reach: number): { d: number; at: number } | null {
  let best: { d: number; at: number } | null = null;
  for (const e of edges) for (const t of lines) {
    const d = t - e;
    if (Math.abs(d) <= reach && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: t };
  }
  return best;
}

/* ---------- typed-in sizes ---------- */

/** Icons, stickers, QR codes and curved text always keep their shape. */
export const keepsShape = (el: DesignElement) => el.type === "icon" || (el.type === "image" && !!(el.qr || el.lottie)) || (el.type === "text" && isCurved(el));

/** A new width or height typed into the panel: same rules as the handles. The top-left corner stays. */
export function sizePatch(el: DesignElement, size: { w?: number; h?: number }): Partial<DesignElement> {
  const w = size.w ?? el.width, h = size.h ?? el.height;
  if (keepsShape(el)) {
    const k = size.w != null ? w / el.width : h / el.height;
    return resizePatch(el, el.width * k, el.height * k, "bottom-right");
  }
  // without its own crop a photo always fills its box by itself
  const img = el.type === "image" && el.crop ? { w: 1, h: 1 } : null;
  const patch = resizePatch(el, w, h, size.w != null ? "middle-right" : "bottom-center", { img });
  return el.type === "text" && size.h != null ? { ...patch, height: r2(h) } : patch;
}

/** Turns an element around its middle (its own turning point is the top-left corner). */
export function turnPatch(el: DesignElement, deg: number): Partial<DesignElement> {
  const at = (d: number) => {
    const a = (d * Math.PI) / 180;
    return { x: (el.width / 2) * Math.cos(a) - (el.height / 2) * Math.sin(a), y: (el.width / 2) * Math.sin(a) + (el.height / 2) * Math.cos(a) };
  };
  const next = ((deg % 360) + 360) % 360;
  const p = at(el.rotation), q = at(next);
  return { rotation: r2(next), x: r2(el.x + p.x - q.x), y: r2(el.y + p.y - q.y) };
}
