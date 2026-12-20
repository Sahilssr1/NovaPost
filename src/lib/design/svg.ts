import { framePath } from "./frames";
import type { DesignDoc, DesignElement, Fill, Background, TextElement } from "./types";

/**
 * Renders a DesignDoc page to a standalone SVG string. Used for fast template
 * previews (no stored bitmaps needed) — the editor (Konva) is the source of
 * truth for exports. Text metrics are estimated, so previews are close but not
 * pixel-identical.
 */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let gid = 0;
type Defs = string[];

function paint(fill: Fill, defs: Defs, w: number, h: number): string {
  if (fill.type === "solid") return fill.color;
  const id = `g${gid++}`;
  const stops = fill.stops.map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join("");
  if (fill.type === "radial") {
    defs.push(`<radialGradient id="${id}" cx="50%" cy="50%" r="50%">${stops}</radialGradient>`);
  } else {
    const [x1, y1, x2, y2] = gradientLine(fill.angle, w, h);
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`);
  }
  return `url(#${id})`;
}

/** CSS-style gradient angle → line endpoints within a w×h box. Shared with the Konva renderer. */
export function gradientLine(angle: number, w: number, h: number): [number, number, number, number] {
  const a = ((angle - 90) * Math.PI) / 180;
  const len = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
  const cx = w / 2;
  const cy = h / 2;
  const dx = (Math.cos(a) * len) / 2;
  const dy = (Math.sin(a) * len) / 2;
  return [round(cx - dx), round(cy - dy), round(cx + dx), round(cy + dy)];
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Very small text-measurement model shared by SVG preview + server-side fitting. */
export function estimateWidth(text: string, fontSize: number, letterSpacing = 0, family = ""): number {
  let w = 0;
  const condensed = /Anton|Bebas|Khand|Oswald/i.test(family);
  for (const ch of text) {
    if (/[ऀ-ॿ]/.test(ch)) w += 0.52;
    else if (/[A-Z]/.test(ch)) w += condensed ? 0.48 : 0.66;
    else if (/[ilI.,'|!:;]/.test(ch)) w += 0.3;
    else if (ch === " ") w += 0.28;
    else if (/[mwMW@]/.test(ch)) w += condensed ? 0.6 : 0.85;
    else w += condensed ? 0.42 : 0.56;
    w += letterSpacing / Math.max(1, fontSize);
  }
  return w * fontSize;
}

export function wrapText(text: string, width: number, fontSize: number, letterSpacing = 0, family = ""): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/(\s+)/).filter((w) => w.length);
    let line = "";
    for (const word of words) {
      const test = line + word;
      if (line && estimateWidth(test.trimEnd(), fontSize, letterSpacing, family) > width) {
        out.push(line.trimEnd());
        line = word.trimStart();
      } else line = test;
    }
    out.push(line.trimEnd());
  }
  return out;
}

export function fitFontSize(el: Pick<TextElement, "text" | "width" | "height" | "fontSize" | "lineHeight" | "letterSpacing" | "fontFamily" | "uppercase">): number {
  let size = el.fontSize;
  const text = el.uppercase ? el.text.toUpperCase() : el.text;
  for (let i = 0; i < 40; i++) {
    const lines = wrapText(text, el.width, size, el.letterSpacing, el.fontFamily);
    const tooWide = lines.some((l) => estimateWidth(l, size, el.letterSpacing, el.fontFamily) > el.width * 1.02);
    if (lines.length * size * el.lineHeight <= el.height && !tooWide) break;
    size *= 0.93;
  }
  return size;
}

function elementSvg(el: DesignElement, defs: Defs, icons: Record<string, string>): string {
  if (el.hidden) return "";
  const { width: w, height: h } = el;
  const t = [`translate(${round(el.x)} ${round(el.y)})`];
  if (el.rotation) t.push(`rotate(${round(el.rotation)})`);
  if (el.flipX || el.flipY) t.push(`translate(${el.flipX ? w : 0} ${el.flipY ? h : 0}) scale(${el.flipX ? -1 : 1} ${el.flipY ? -1 : 1})`);
  let filter = "";
  if (el.shadow) {
    const id = `s${gid++}`;
    defs.push(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${el.shadow.offsetX}" dy="${el.shadow.offsetY}" stdDeviation="${el.shadow.blur / 2}" flood-color="${el.shadow.color}"/></filter>`);
    filter = ` filter="url(#${id})"`;
  }
  const stroke = el.stroke && el.stroke.width > 0 ? ` stroke="${el.stroke.color}" stroke-width="${el.stroke.width}"` : "";
  let body = "";

  if (el.type === "shape") {
    const p = paint(el.fill, defs, w, h);
    switch (el.shape) {
      case "rect":
      case "line":
        body = `<rect width="${w}" height="${h}" rx="${Math.min(el.cornerRadius, w / 2, h / 2)}" fill="${p}"${stroke}/>`;
        break;
      case "ellipse":
      case "blob":
        body = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${p}"${stroke}/>`;
        break;
      case "ring":
        body = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w * 0.44}" ry="${h * 0.44}" fill="none" stroke="${p}" stroke-width="${Math.min(w, h) * 0.12}"/>`;
        break;
      case "triangle":
        body = `<polygon points="${w / 2},0 ${w},${h} 0,${h}" fill="${p}"${stroke}/>`;
        break;
      case "arrow":
        body = `<polygon points="0,${h * 0.35} ${w * 0.65},${h * 0.35} ${w * 0.65},0 ${w},${h / 2} ${w * 0.65},${h} ${w * 0.65},${h * 0.65} 0,${h * 0.65}" fill="${p}"${stroke}/>`;
        break;
      case "star":
      case "polygon": {
        const n = el.shape === "star" ? (el.points ?? 5) : (el.sides ?? 6);
        const pts: string[] = [];
        const count = el.shape === "star" ? n * 2 : n;
        for (let i = 0; i < count; i++) {
          const r = el.shape === "star" && i % 2 ? (el.innerRatio ?? 0.45) : 1;
          const a = -Math.PI / 2 + (i * Math.PI * 2) / count;
          pts.push(`${round(w / 2 + (Math.cos(a) * r * w) / 2)},${round(h / 2 + (Math.sin(a) * r * h) / 2)}`);
        }
        body = `<polygon points="${pts.join(" ")}" fill="${p}"${stroke}/>`;
        break;
      }
      case "path": {
        const box = el.pathBox ?? 100;
        body = `<path d="${esc(el.path ?? "")}" transform="scale(${round(w / box)} ${round(h / box)})" fill="${p}"/>`;
        break;
      }
    }
  } else if (el.type === "image") {
    const id = `c${gid++}`;
    const framed = framePath(el.frame, w, h);
    defs.push(framed ? `<clipPath id="${id}"><path d="${framed}"/></clipPath>` : `<clipPath id="${id}"><rect width="${w}" height="${h}" rx="${Math.min(el.cornerRadius, w / 2, h / 2)}"/></clipPath>`);
    let tint = "";
    if (el.tint) {
      const fid = `t${gid++}`;
      defs.push(`<filter id="${fid}" color-interpolation-filters="sRGB"><feFlood flood-color="${esc(el.tint)}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`);
      tint = ` filter="url(#${fid})"`;
    }
    body = `<g clip-path="url(#${id})"><image href="${esc(el.src)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"${tint}/></g>`;
    if (stroke) body += framed ? `<path d="${framed}" fill="none" stroke-linejoin="round"${stroke}/>` : `<rect width="${w}" height="${h}" rx="${el.cornerRadius}" fill="none"${stroke}/>`;
  } else if (el.type === "icon") {
    const raw = icons[el.icon];
    if (raw) {
      const m = raw.match(/viewBox="([^"]+)"/);
      const vb = m ? m[1] : "0 0 24 24";
      // Colour emoji/stickers carry their own gradients: give their ids a per-element prefix so two icons never clash.
      const pre = `i${gid++}-`;
      const inner = raw
        .replace(/^[\s\S]*?<svg[^>]*>/, "")
        .replace(/<\/svg>\s*$/, "")
        .replace(/currentColor/g, el.color)
        .replace(/\bid="([^"]+)"/g, (_m, i) => `id="${pre}${i}"`)
        .replace(/url\(#([^)]+)\)/g, (_m, i) => `url(#${pre}${i})`)
        .replace(/href="#([^"]+)"/g, (_m, i) => `href="#${pre}${i}"`);
      body = `<svg width="${w}" height="${h}" viewBox="${vb}" color="${el.color}">${inner}</svg>`;
    } else body = `<circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 2.4}" fill="${el.color}" opacity=".5"/>`;
  } else if (el.type === "text") {
    const size = el.autoFit ? fitFontSize(el) : el.fontSize;
    const text = el.uppercase ? el.text.toUpperCase() : el.text;
    const lines = wrapText(text, el.width, size, el.letterSpacing, el.fontFamily);
    const lh = size * el.lineHeight;
    const blockH = lines.length * lh;
    const y0 = el.verticalAlign === "middle" ? (h - blockH) / 2 : el.verticalAlign === "bottom" ? h - blockH : 0;
    const anchor = el.align === "center" ? "middle" : el.align === "right" ? "end" : "start";
    const ax = el.align === "center" ? w / 2 : el.align === "right" ? w : 0;
    const p = paint(el.fill, defs, w, h);
    if (el.background) {
      const pad = el.background.padding;
      body += `<rect x="${-pad}" y="${y0 - pad}" width="${w + 2 * pad}" height="${blockH + 2 * pad}" rx="${el.background.radius}" fill="${el.background.color}"/>`;
    }
    body += `<text font-family="'${esc(el.fontFamily)}', 'Noto Sans Devanagari', sans-serif" font-size="${round(size)}" font-weight="${el.fontWeight}"${el.italic ? ' font-style="italic"' : ""} letter-spacing="${el.letterSpacing}" fill="${p}" text-anchor="${anchor}"${stroke}>`;
    lines.forEach((line, i) => {
      body += `<tspan x="${ax}" y="${round(y0 + i * lh + lh * 0.5 + size * 0.35)}">${esc(line)}</tspan>`;
    });
    body += `</text>`;
  }
  return `<g transform="${t.join(" ")}" opacity="${el.opacity ?? 1}"${filter}>${body}</g>`;
}

function backgroundSvg(bg: Background, defs: Defs, w: number, h: number) {
  if (bg.type === "image") {
    return `<image href="${esc(bg.src)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>${bg.overlay ? `<rect width="${w}" height="${h}" fill="${bg.overlay}"/>` : ""}`;
  }
  return `<rect width="${w}" height="${h}" fill="${paint(bg, defs, w, h)}"/>`;
}

export function designToSvg(doc: DesignDoc, opts: { page?: number; icons?: Record<string, string>; maxWidth?: number } = {}): string {
  const page = doc.pages[opts.page ?? 0] ?? doc.pages[0];
  const defs: Defs = [];
  const content = backgroundSvg(page.background, defs, doc.width, doc.height) + page.elements.map((el) => elementSvg(el, defs, opts.icons ?? {})).join("");
  const outW = opts.maxWidth ? Math.min(opts.maxWidth, doc.width) : doc.width;
  const outH = Math.round((outW / doc.width) * doc.height);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${outW}" height="${outH}" viewBox="0 0 ${doc.width} ${doc.height}"><defs>${defs.join("")}</defs>${content}</svg>`;
}

export function iconNamesIn(doc: DesignDoc): string[] {
  const s = new Set<string>();
  for (const p of doc.pages) for (const el of p.elements) if (el.type === "icon") s.add(el.icon);
  return [...s];
}
