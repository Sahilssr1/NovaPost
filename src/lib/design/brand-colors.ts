import type { Background, DesignDoc, DesignElement, DesignPage, Fill } from "./types";
import { contrast, INK } from "../brand";
import { formatColor, fromOklch, hueDistance, mapFill, parseColor, toOklch } from "./variants";

/**
 * "Use my brand colours": paints a design in the colours of a brand kit.
 *  - The design's colours are put into families (one hue each). The family that covers the most becomes the
 *    first brand colour, the next one the second, and so on. Lighter and darker shades stay lighter and darker.
 *  - White, black, greys and photos keep their colours; pale tints take the hue of the brand.
 *  - Every text and icon is then checked against what is behind it and changed if it can't be read any more.
 *  - `turn` picks another arrangement of the same colours (the Shuffle button).
 * Locked parts are left alone. Pure functions: no DOM.
 */

type Lch = { L: number; C: number; h: number };
const NEUTRAL_C = 0.012;
/** Hues closer than this belong to one family. */
const FAMILY = 25;

const hex6 = (c: string) => {
  const p = parseColor(c);
  return p ? formatColor({ ...p, a: 1 }, "#") : null;
};
const lchOf = (c: string): (Lch & { a: number }) | null => {
  const p = parseColor(c);
  return p ? { ...toOklch(p), a: p.a } : null;
};
/** Back to a colour text; less colourful when the screen can't show it. */
function paint({ L, C, h }: Lch, a: number, like: string): string {
  let chroma = C;
  let rgb = fromOklch(L, chroma, h);
  for (let i = 0; i < 40 && rgb.some((v) => v < -0.001 || v > 1.001); i++) {
    chroma *= 0.92;
    rgb = fromOklch(L, chroma, h);
  }
  return formatColor({ r: rgb[0], g: rgb[1], b: rgb[2], a }, like);
}

/** From this contrast on a shape is clearly seen. */
const SEEN = 1.8;

/** neutral = white…black, tint = pale colour, ink = almost black, colour = everything else */
const kindOf = ({ L, C }: Lch) => (C < NEUTRAL_C ? "neutral" : L > 0.9 && C < 0.07 ? "tint" : L < 0.3 && C < 0.06 ? "ink" : "colour");

const colorsIn = (f: Fill | Background) => (f.type === "solid" ? [f.color] : f.type === "image" ? (f.overlay ? [f.overlay] : []) : f.stops.map((s) => s.color));

/** The one colour a fill looks like from far away; null for a picture, a soft glow or something see-through. */
function solidOf(f: Fill | Background): string | null {
  if (f.type === "image") return null;
  const all = colorsIn(f).map(parseColor).filter((c) => !!c);
  if (!all.length || all.some((c) => c.a < 0.5)) return null;
  const mean = (k: "r" | "g" | "b") => all.reduce((s, c) => s + c[k], 0) / all.length;
  return formatColor({ r: mean("r"), g: mean("g"), b: mean("b"), a: 1 }, "#");
}

/** A plain shape behind everything that covers the page works as the background. */
const isBase = (doc: DesignDoc, el: DesignElement) => el.type === "shape" && el.shape === "rect" && el.width * el.height >= doc.width * doc.height * 0.9;

type Family = { lead: Lch; weight: number };

function families(doc: DesignDoc, pages: number[]): Family[] {
  const area = doc.width * doc.height;
  const weights = new Map<string, number>();
  const add = (c: string, w: number) => {
    const k = hex6(c);
    if (k) weights.set(k, (weights.get(k) ?? 0) + w * (parseColor(c)?.a ?? 1));
  };
  const addFill = (f: Fill | Background, w: number) => colorsIn(f).forEach((c, _, all) => add(c, w / all.length));
  for (const i of pages) {
    const p = doc.pages[i];
    addFill(p.background, area * 2);
    for (const el of p.elements) {
      if (el.hidden || el.locked) continue;
      const a = Math.min(area, el.width * el.height) * el.opacity;
      if (el.type === "shape") addFill(el.fill, a);
      else if (el.type === "text") {
        addFill(el.fill, a * 0.25);
        if (el.background) add(el.background.color, a);
      } else if (el.type === "icon") add(el.color, a * 0.5);
      else if (el.tint) add(el.tint, a);
    }
  }
  const list: Family[] = [];
  const sorted = [...weights].map(([c, w]) => ({ lch: lchOf(c)!, w })).filter((x) => kindOf(x.lch) === "colour").sort((a, b) => b.w - a.w);
  for (const { lch, w } of sorted) {
    const f = list.find((x) => hueDistance(x.lead.h, lch.h) <= FAMILY);
    if (f) f.weight += w;
    else list.push({ lead: lch, weight: w });
  }
  return list.sort((a, b) => b.weight - a.weight);
}

/** How many different arrangements Shuffle can show for this palette. */
export const lookCount = (palette: string[]) => {
  const n = new Set(palette.map(hex6).filter(Boolean)).size;
  return n ? (n <= 2 ? n : n * 2) * 2 : 0;
};

/** The palette in the order for this turn: each colour gets its chance to be the main one. */
function orderFor(palette: string[], turn: number): { order: string[]; flip: boolean } {
  const all = [...new Set(palette.map(hex6).filter((c): c is string => !!c))];
  const n = all.length;
  const ways = n <= 2 ? n : n * 2;
  const t = ((turn % (ways * 2)) + ways * 2) % (ways * 2);
  const way = Math.floor(t / 2);
  const turned = all.map((_, i) => all[(i + way) % n]);
  return { order: way >= n ? [turned[0], ...turned.slice(1).reverse()] : turned, flip: t % 2 === 1 };
}

/** Paints these pages in the palette. Pages that weren't asked for are returned as they are. */
export function brandRecolor(doc: DesignDoc, palette: string[], turn = 0, pages: number[] = doc.pages.map((_, i) => i)): DesignDoc {
  const { order, flip } = orderFor(palette, turn);
  if (!order.length) return doc;
  const fams = families(doc, pages);
  const todo = new Set(pages);
  return { ...doc, pages: doc.pages.map((p, i) => (todo.has(i) ? paintPage(doc, p, fams, order, flip) : p)) };
}

function paintPage(doc: DesignDoc, page: DesignPage, fams: Family[], order: string[], flip: boolean): DesignPage {
  const brand = order.map((c) => ({ hex: c, ...lchOf(c)! }));
  const main = brand[0];
  // a palette of one or two colours gets a deeper and a lighter shade of the main one, so parts don't melt together
  for (const d of main.L > 0.6 ? [-0.25, -0.4] : [0.28, -0.14]) {
    if (brand.length >= 3) break;
    const s = { L: main.L + d, C: main.C, h: main.h, a: 1 };
    brand.push({ hex: paint(s, 1, "#"), ...s });
  }
  const baseColors = colorsIn(page.background);
  const baseLch = page.background.type === "image" ? null : lchOf(baseColors[0]);
  const plainBase = !baseLch || kindOf(baseLch) !== "colour";
  // flipped look: a colourful page turns pale, a white page turns colourful
  const strongBase = plainBase && flip && !!baseLch;
  const shiftBy = strongBase ? 1 : 0;

  const swap = (c: string): string => {
    const x = lchOf(c);
    if (!x) return c;
    const kind = kindOf(x);
    if (kind === "tint") return main.C < 0.03 ? c : paint({ L: x.L, C: x.C, h: main.h }, x.a, c);
    if (kind !== "colour") return c;
    const at = fams.findIndex((f) => hueDistance(f.lead.h, x.h) <= FAMILY);
    if (at < 0) return c;
    const to = brand[(at + shiftBy) % brand.length];
    const lead = fams[at].lead;
    const d = x.L - lead.L;
    if (Math.abs(d) < 0.02 && x.a === 1 && c.startsWith("#")) return to.hex;
    let L = to.L + d;
    if (L > 0.97 || L < Math.min(0.25, to.L - 0.02)) L = to.L - d;
    return paint({ L: Math.min(0.97, Math.max(0.12, L)), C: to.C * Math.min(1.3, Math.max(0.3, x.C / Math.max(0.01, lead.C))), h: to.h }, x.a, c);
  };
  /** the page background and shapes that fill the page */
  const swapBase = (c: string): string => {
    const x = lchOf(c);
    if (!x || !baseLch) return swap(c);
    const d = x.L - baseLch.L;
    if (strongBase) return Math.abs(d) < 0.01 ? main.hex : paint({ L: Math.min(0.95, Math.max(0.12, main.L + d * 0.6)), C: main.C, h: main.h }, x.a, c);
    if (flip && !plainBase) return paint({ L: Math.min(0.985, Math.max(0.9, 0.955 + d * 0.2)), C: Math.min(0.035, main.C), h: main.h }, x.a, c);
    return swap(c);
  };

  /** In a gradient the pale end follows the coloured end, else it would run from almost white to very dark. */
  const swapFill = <T extends Fill | Background>(f: T, fn = swap): T => {
    if (f.type !== "linear" && f.type !== "radial") return mapFill(f, fn);
    const lead = f.stops.map((s) => lchOf(s.color)).filter((x) => x && kindOf(x) === "colour").sort((a, b) => b!.C - a!.C)[0];
    const to = lead && lchOf(fn(paint(lead, 1, "#")));
    if (!to) return mapFill(f, fn);
    return mapFill(f, (c) => {
      const x = lchOf(c);
      if (!x || kindOf(x) !== "tint") return fn(c);
      return paint({ L: Math.min(0.97, to.L + (x.L - lead!.L) * 0.8), C: to.C * 0.75, h: to.h }, x.a, c);
    });
  };

  const background = swapFill(page.background, swapBase);
  const done: DesignElement[] = [];
  page.elements.forEach((el, i) => {
    if (el.locked) return void done.push(el);
    const n: Record<string, unknown> = { ...el };
    if (el.stroke) n.stroke = { ...el.stroke, color: swap(el.stroke.color) };
    if (el.shadow) n.shadow = { ...el.shadow, color: swap(el.shadow.color) };
    // what this element lies on, before and after
    const under = backings(page.elements, i, page.background).flatMap((b) => compare(b.at < 0 ? page.background : (page.elements[b.at] as { fill: Fill }).fill, b.at < 0 ? background : (done[b.at] as { fill: Fill }).fill));
    if (el.type === "text") {
      let fill = swapFill(el.fill);
      let on = under;
      if (el.background) {
        const to = swap(el.background.color);
        n.background = { ...el.background, color: to };
        if ((parseColor(to)?.a ?? 1) >= 0.5) on = [{ before: hex6(el.background.color), after: hex6(to) }];
      }
      const before = solidOf(el.fill), after = solidOf(fill);
      if (before && after) {
        const fixed = readable(before, after, on, 4.5, brand);
        if (fixed !== after) fill = { type: "solid", color: fixed };
      }
      n.fill = fill;
      if (el.effect?.color) n.effect = { ...el.effect, color: swap(el.effect.color) };
    } else if (el.type === "icon") {
      const before = hex6(el.color), to = swap(el.color), after = hex6(to);
      const fixed = before && after ? readable(before, after, under, 3, brand) : after;
      n.color = !fixed || fixed === after ? to : fixed;
    } else if (el.type === "shape") {
      const fill = swapFill(el.fill, isBase(doc, el) ? swapBase : swap);
      const before = solidOf(el.fill), after = solidOf(fill);
      const kind = before ? kindOf(lchOf(before)!) : "neutral";
      // a coloured shape that could be seen before must not melt into what is behind it
      n.fill = before && after && kind === "colour" && !isBase(doc, el) && under.some((u) => u.before && u.after && contrast(before, u.before) >= 1.25 && contrast(after, u.after) < Math.min(SEEN, contrast(before, u.before) * 0.6))
        ? { type: "solid", color: standOut(after, under, brand) }
        : fill;
    } else {
      if (el.tint) n.tint = swap(el.tint);
      // the "your logo" and "your photo" pictures of templates are our own SVGs, with the template's colours in them
      if (el.placeholder && el.src.startsWith("data:image/svg")) n.src = el.src.replace(/(%23|#)([0-9a-f]{6})(?![0-9a-f])/gi, (_, sign: string, c: string) => sign + swap(`#${c}`).slice(1, 7));
    }
    done.push(n as DesignElement);
  });
  return { ...page, background, elements: done };
}

type Under = { before: string | null; after: string | null };

/** Every end of a gradient counts: text must be readable on the light part and on the dark part. */
function compare(before: Fill | Background, after: Fill | Background): Under[] {
  const a = colorsIn(before), b = colorsIn(after);
  return a.filter((c) => (parseColor(c)?.a ?? 1) >= 0.5).map((c) => ({ before: hex6(c), after: hex6(b[a.indexOf(c)] ?? b[0]) }));
}

/**
 * What lies behind the middle of element `i`, from near to far, down to the first thing that surely covers it.
 * `at` is the element's place, -1 = the page. Empty when that is a picture: then nothing can be said.
 */
function backings(els: DesignElement[], i: number, bg: Background): { at: number }[] {
  const el = els[i];
  const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
  const out: { at: number }[] = [];
  for (let j = i - 1; j >= 0; j--) {
    const b = els[j];
    if (b.hidden || b.opacity < 0.5 || b.type === "text" || b.type === "icon") continue;
    if (cx < b.x || cx > b.x + b.width || cy < b.y || cy > b.y + b.height) continue;
    if (b.type === "image") {
      if (b.placeholder && b.role) continue;
      return out;
    }
    if (b.shape === "line" || b.shape === "arrow" || b.shape === "ring") continue;
    if (!solidOf(b.fill)) continue;
    out.push({ at: j });
    // a box or a circle surely covers the middle; other outlines only maybe, so what is further back counts too
    const dx = (cx - b.x - b.width / 2) / (b.width / 2), dy = (cy - b.y - b.height / 2) / (b.height / 2);
    if (b.shape === "rect" || (b.shape === "ellipse" && dx * dx + dy * dy < 1)) return out;
  }
  if (solidOf(bg)) out.push({ at: -1 });
  return out;
}

type Brand = (Lch & { hex: string })[];
const shades = (c: string) => {
  const x = lchOf(c)!;
  return [0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.48, -0.48].map((d) => x.L + d).filter((L) => L >= 0.2 && L <= 0.96).map((L) => paint({ ...x, L }, 1, "#"));
};

/** `after` if it can be read as well as the text could before, else the closest colour that can. */
function readable(before: string, after: string, under: Under[], most: number, brand: Brand): string {
  // something it was never readable on isn't really behind it
  const on = under.flatMap((u) => (u.before && u.after && contrast(before, u.before) >= 1.6 ? [{ bg: u.after, need: Math.min(most, contrast(before, u.before) * 0.95) }] : []));
  const score = (c: string) => Math.min(...on.map((o) => contrast(c, o.bg) / o.need));
  if (!on.length || score(after) >= 1) return after;
  const plain = kindOf(lchOf(before)!) !== "colour";
  const options = plain ? ["#FFFFFF", INK] : [...brand.map((b) => b.hex), ...shades(after), "#FFFFFF", INK];
  return options.find((c) => score(c) >= 1) ?? ["#FFFFFF", INK, ...options].reduce((a, b) => (score(b) > score(a) ? b : a));
}

function standOut(after: string, under: Under[], brand: Brand): string {
  const seen = (c: string) => Math.min(...under.map((u) => (u.after ? contrast(c, u.after) : 9)));
  const options = [...brand.map((b) => b.hex), ...shades(after)];
  return options.find((c) => seen(c) >= SEEN) ?? options.reduce((a, b) => (seen(b) > seen(a) ? b : a), after);
}
