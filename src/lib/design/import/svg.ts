/**
 * SVG (CorelDRAW / Illustrator / Inkscape export) → DesignDoc. Runs in the browser, which measures every
 * element for us (getBBox / getScreenCTM), so transforms and CSS classes are already resolved.
 *  - <text> → editable text (one element per text block; tspans on different lines become line breaks)
 *  - a full-size plain rectangle at the bottom → page background colour
 *  - all other drawing between two texts → one crisp SVG image ("vector art"), cut to its own bounds
 * Text exported "as curves" is just drawing, so it stays art: export with text as text.
 */
import { fetchFontList } from "../google-fonts";
import { estimateWidth } from "../svg";
import { DESIGN_SCHEMA_VERSION, type Background, type DesignDoc, type DesignElement } from "../types";
import { clamp, cssToHex, matchFont, newId, targetSize, textRole, tidy, type ImportReport, type ProgressFn, type ReportItem, type UploadFn } from "./common";

const SVG_NS = "http://www.w3.org/2000/svg";
const SKIP = new Set(["defs", "clippath", "mask", "symbol", "pattern", "lineargradient", "radialgradient", "filter", "style", "title", "desc", "metadata", "script", "marker", "font", "font-face"]);
const LEAF = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "image", "use"]);
const STYLE_PROPS = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "paint-order", "mix-blend-mode"];

/** Basic clean-up before the file touches the page: no scripts, event handlers or remote links. */
function sanitize(svg: string): string {
  return svg
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("|')\s*(javascript:|https?:|\/\/)[^"']*\2/gi, "");
}

const fmt = (m: DOMMatrix) => `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((n) => Math.round(n * 1e4) / 1e4).join(" ")})`;

export async function importSvg(file: File, formatKey: string, upload: UploadFn, progress: ProgressFn): Promise<{ doc: DesignDoc; report: ImportReport }> {
  progress("Reading the SVG file…", 0.02);
  await fetchFontList(); // so fonts like Allura or Caveat are recognised
  const source = sanitize(await file.text());
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
  const src = parsed.documentElement;
  if (src.nodeName.toLowerCase() !== "svg" || parsed.querySelector("parsererror")) throw new Error("This doesn't look like a valid SVG file.");

  // size from viewBox (or width/height)
  const vb = (src.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);
  const num = (v: string | null) => parseFloat(v ?? "") || 0;
  const [vx, vy, vw, vh] = vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? vb : [0, 0, num(src.getAttribute("width")) || 1080, num(src.getAttribute("height")) || 1080];
  const size = targetSize(vw, vh, formatKey);
  const s = size.width / vw;

  // mount off-screen at 1 user unit = 1 px so the browser can measure everything
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none;z-index:-1";
  const root = document.importNode(src, true) as unknown as SVGSVGElement;
  root.setAttribute("width", String(vw));
  root.setAttribute("height", String(vh));
  root.setAttribute("viewBox", `${vx} ${vy} ${vw} ${vh}`);
  root.setAttribute("preserveAspectRatio", "none");
  host.appendChild(root);
  document.body.appendChild(host);

  const items: ReportItem[] = [];
  const warnings = new Set<string>();
  const elements: DesignElement[] = [];
  let background: Background = { type: "solid", color: "#FFFFFF" };

  try {
    if (document.fonts?.ready) await document.fonts.ready;
    const toRoot = root.getScreenCTM()!.inverse();
    const rel = (el: SVGGraphicsElement) => toRoot.multiply(el.getScreenCTM() ?? new DOMMatrix());
    // shared definitions (gradients, clip paths, CSS classes) copied into every art piece
    const defs = [
      ...root.querySelectorAll("defs"),
      ...[...root.querySelectorAll("style, linearGradient, radialGradient, clipPath, mask, pattern, symbol, filter")].filter((n) => !n.closest("defs")),
    ]
      .map((n) => n.outerHTML)
      .join("");

    // walk in drawing order, collecting leaves (text or graphic)
    type Leaf = { el: SVGGraphicsElement; text: boolean; opacity: number; clipOwner?: SVGGraphicsElement };
    const leaves: Leaf[] = [];
    const walk = (node: Element, opacity: number, clipOwner?: SVGGraphicsElement) => {
      for (const child of [...node.children]) {
        const tag = child.nodeName.toLowerCase().replace(/^svg:/, "");
        if (SKIP.has(tag)) continue;
        const cs = getComputedStyle(child);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        const op = opacity * (parseFloat(cs.opacity) || (cs.opacity === "0" ? 0 : 1));
        if (op <= 0.001) continue;
        const g = child as SVGGraphicsElement;
        const clip = child.getAttribute("clip-path") || cs.clipPath !== "none" ? g : clipOwner;
        if (tag === "text") leaves.push({ el: g, text: true, opacity: op });
        else if (tag === "g" || tag === "a" || tag === "svg" || tag === "switch") walk(child, op, clip === g ? g : clipOwner);
        else if (LEAF.has(tag)) leaves.push({ el: g, text: false, opacity: op, clipOwner: clipOwner });
      }
    };
    walk(root, 1);
    if (!leaves.some((l) => l.text)) warnings.add("No editable text found. If the text was exported “as curves”, export again with text as text.");

    // bottom full-size plain rectangle → background colour
    const first = leaves[0];
    if (first && !first.text && first.el.nodeName.toLowerCase() === "rect") {
      const b = first.el.getBBox(), m = rel(first.el);
      const r = new DOMRect(b.x, b.y, b.width, b.height);
      const p1 = new DOMPoint(r.left, r.top).matrixTransform(m), p2 = new DOMPoint(r.right, r.bottom).matrixTransform(m);
      const col = cssToHex(getComputedStyle(first.el).fill);
      if (col && first.opacity > 0.99 && Math.min(p1.x, p2.x) <= vx + 1 && Math.min(p1.y, p2.y) <= vy + 1 && Math.abs(p2.x - p1.x) >= vw - 2 && Math.abs(p2.y - p1.y) >= vh - 2 && !/url/.test(getComputedStyle(first.el).fill)) {
        background = { type: "solid", color: col };
        items.push({ name: "Background", kind: "background", note: "Solid colour" });
        leaves.shift();
      }
    }

    // group graphics into pieces of art between texts
    const runs: (Leaf | Leaf[])[] = [];
    for (const l of leaves) {
      if (l.text) runs.push(l);
      else if (Array.isArray(runs[runs.length - 1])) (runs[runs.length - 1] as Leaf[]).push(l);
      else runs.push([l]);
    }

    let artN = 0, done = 0;
    for (const r of runs) {
      done++;
      progress(Array.isArray(r) ? "Converting vector art…" : "Reading text…", 0.05 + (0.9 * done) / runs.length);
      if (!Array.isArray(r)) {
        // ---------- text ----------
        const el = r.el as SVGTextElement;
        const cs = getComputedStyle(el);
        // lines: tspans that start a new baseline
        const lines: string[] = [];
        let lastY: string | null = null;
        const spans = [...el.querySelectorAll("tspan")].filter((t) => !t.querySelector("tspan"));
        if (spans.length) {
          for (const t of spans) {
            // a tspan starts a new line when it moves to a different y (or shifts down with dy)
            const y = t.getAttribute("y")?.split(/[\s,]+/)[0] ?? null;
            const dy = parseFloat(t.getAttribute("dy") ?? "0") || 0;
            const newLine = !lines.length || (y !== null && y !== lastY) || (y === null && dy > 0);
            if (newLine) lines.push(t.textContent ?? "");
            else lines[lines.length - 1] += t.textContent ?? "";
            if (y !== null) lastY = y;
          }
        } else lines.push(el.textContent ?? "");
        const text = lines.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
        if (!text) continue;
        const m = rel(el);
        const scale = Math.hypot(m.a, m.b) || 1;
        const rot = (Math.atan2(m.b, m.a) * 180) / Math.PI;
        const bb = el.getBBox();
        const c = new DOMPoint(bb.x + bb.width / 2, bb.y + bb.height / 2).matrixTransform(m);
        const fontSize = clamp((parseFloat(cs.fontSize) || 16) * scale * s, 4, 2000);
        const f = matchFont(cs.fontFamily, text, parseInt(cs.fontWeight) || undefined);
        if (!f.matched) warnings.add(`Font “${f.original || "unknown"}” isn't in Kalavix, so ${f.family} is used instead.`);
        const anchor = (el.getAttribute("text-anchor") || cs.textAnchor || "start").toLowerCase();
        const align = anchor === "middle" ? "center" : anchor === "end" ? "right" : "left";
        const pad = fontSize * 0.15;
        const letterSpacing = clamp((parseFloat(cs.letterSpacing) || 0) * scale * s, -20, 200);
        // our font may be wider than the original: never make the box narrower than the text needs
        const est = Math.max(...text.split("\n").map((ln) => estimateWidth(ln, fontSize, letterSpacing, f.family)));
        const w = Math.max(bb.width * scale * s * 1.06, est * 1.1) + pad * 2;
        const nLines = lines.filter(Boolean).length || 1;
        const h = Math.max(bb.height * scale * s + pad, nLines * fontSize * 1.2);
        const cx = (c.x - vx) * s, cy = (c.y - vy) * s;
        const fillCss = cs.fill;
        if (/url/.test(fillCss)) warnings.add(`Text “${text.slice(0, 24)}” has a gradient fill; a plain colour is used instead.`);
        const strokeHex = cssToHex(cs.stroke);
        elements.push(tidy({
          id: newId("t"), name: text.slice(0, 40), type: "text", text,
          x: cx - w / 2, y: cy - h / 2, width: w, height: h, rotation: Math.abs(rot) > 0.5 ? rot : 0, opacity: clamp(r.opacity, 0, 1),
          fontFamily: f.family, fontSize: Math.round(fontSize * 10) / 10, fontWeight: f.weight, italic: f.italic || cs.fontStyle === "italic" || undefined,
          fill: { type: "solid", color: cssToHex(fillCss) ?? "#000000" }, align, verticalAlign: "middle", lineHeight: 1.2,
          letterSpacing, role: textRole("", text),
          stroke: strokeHex && parseFloat(cs.strokeWidth) > 0 ? { color: strokeHex, width: clamp(parseFloat(cs.strokeWidth) * scale * s, 0, 200) } : undefined,
        }));
        items.push({ name: text.slice(0, 40), kind: "text", note: `${f.family} ${f.weight}${f.matched ? "" : ` (was ${f.original})`}` });
        continue;
      }

      // ---------- a piece of vector art ----------
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const parts: string[] = [];
      for (const l of r) {
        const br = l.el.getBoundingClientRect();
        if (br.width === 0 && br.height === 0) continue;
        const a = new DOMPoint(br.left, br.top).matrixTransform(toRoot), b = new DOMPoint(br.right, br.bottom).matrixTransform(toRoot);
        minX = Math.min(minX, a.x, b.x); minY = Math.min(minY, a.y, b.y); maxX = Math.max(maxX, a.x, b.x); maxY = Math.max(maxY, a.y, b.y);
        // copy the element with its resolved colours, placed with its full transform
        const clone = l.el.cloneNode(true) as SVGGraphicsElement;
        const cs = getComputedStyle(l.el);
        const style = STYLE_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).filter((x) => !x.endsWith(":")).join(";");
        clone.setAttribute("style", `${clone.getAttribute("style") ?? ""};${style}`);
        clone.removeAttribute("transform");
        clone.removeAttribute("class");
        const own = fmt(rel(l.el)); // includes the element's own transform, so the copy has none
        let part = `<g transform="${own}" opacity="${Math.round(l.opacity * 1000) / 1000}">${clone.outerHTML}</g>`;
        if (l.clipOwner) {
          // keep the nearest clipping group: draw inside its coordinate system, clipped by it
          const cm = rel(l.clipOwner);
          const clipRef = l.clipOwner.getAttribute("clip-path") ?? getComputedStyle(l.clipOwner).clipPath;
          part = `<g transform="${fmt(cm)}"><g clip-path="${clipRef.replace(/"/g, "'")}"><g transform="${fmt(cm.inverse())}">${part}</g></g></g>`;
        }
        parts.push(part);
      }
      if (!parts.length || !(maxX > minX) || !(maxY > minY)) continue;
      // keep inside the page
      minX = Math.max(minX, vx); minY = Math.max(minY, vy); maxX = Math.min(maxX, vx + vw); maxY = Math.min(maxY, vy + vh);
      if (maxX - minX < 0.5 || maxY - minY < 0.5) continue;
      const bw = maxX - minX, bh = maxY - minY;
      const svg = `<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${minX} ${minY} ${bw} ${bh}" width="${Math.round(bw * s * 100) / 100}" height="${Math.round(bh * s * 100) / 100}" preserveAspectRatio="none">${defs}${parts.join("")}</svg>`;
      if (/<image[^>]+href=["'](?!data:|#)/i.test(svg)) warnings.add("Some pictures were linked (not embedded) in the SVG and are missing. Export with images embedded.");
      const url = await upload(new Blob([svg], { type: "image/svg+xml" }), `art-${++artN}.svg`);
      const full = bw >= vw - 1 && bh >= vh - 1;
      elements.push(tidy({
        id: newId("a"), name: full && !elements.length ? "Background art" : `Art ${artN}`, type: "image", src: url,
        x: (minX - vx) * s, y: (minY - vy) * s, width: bw * s, height: bh * s, rotation: 0, opacity: 1, cornerRadius: 0,
      }));
      items.push({ name: `Art ${artN}`, kind: "art", note: `${r.length} shape${r.length > 1 ? "s" : ""}` });
    }
  } finally {
    host.remove();
  }

  if (elements.length > 500) throw new Error(`This file makes ${elements.length} elements; the editor allows 500.`);
  progress("Done", 1);
  const doc: DesignDoc = { schemaVersion: DESIGN_SCHEMA_VERSION, width: size.width, height: size.height, pages: [{ id: newId("p"), background, elements }] };
  return { doc, report: { items, warnings: [...warnings], sourceWidth: vw, sourceHeight: vh } };
}
