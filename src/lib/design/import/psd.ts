/**
 * Photoshop (.psd) → DesignDoc. Runs in the browser (ag-psd draws each layer to a canvas).
 *  - text layers   → editable text (font matched to our fonts, size, colour, alignment, stroke/shadow)
 *  - rect/ellipse shape layers with a plain colour → shapes
 *  - everything else (photos, smart objects, complex vectors) → PNG images
 *  - clipping masks and layer masks are baked into the image; adjustment layers are skipped (reported)
 */
import { fetchFontList } from "../google-fonts";
import type { Layer, Psd, Color } from "ag-psd";
import { estimateWidth } from "../svg";
import { DESIGN_SCHEMA_VERSION, type Background, type DesignDoc, type DesignElement } from "../types";
import {
  canvasToBlob, clamp, isLogoName, isPhotoSlotName, matchFont, newId, rgbHex, targetSize, textRole, tidy,
  type ImportReport, type ProgressFn, type ReportItem, type UploadFn,
} from "./common";

const toHex = (c?: Color): string => {
  if (!c) return "#000000";
  if ("fr" in c) return rgbHex(c.fr * 255, c.fg * 255, c.fb * 255);
  if ("r" in c) return rgbHex(c.r, c.g, c.b);
  if ("k" in c && !("c" in c)) return rgbHex(255 - (c as { k: number }).k * 2.55, 255 - (c as { k: number }).k * 2.55, 255 - (c as { k: number }).k * 2.55);
  if ("c" in c) {
    const { c: C, m, y, k } = c as { c: number; m: number; y: number; k: number };
    const f = (v: number) => 255 * (1 - v / 100) * (1 - k / 100);
    return rgbHex(f(C), f(m), f(y));
  }
  return "#000000";
};

const units = (v?: { value: number }) => v?.value ?? 0;
const visible = (l: Layer) => !l.hidden;
const hasBox = (l: Layer) => (l.right ?? 0) > (l.left ?? 0) && (l.bottom ?? 0) > (l.top ?? 0);

/** A layer's own pixels with its layer mask applied. */
function maskedCanvas(l: Layer): HTMLCanvasElement | null {
  const src = l.canvas;
  if (!src || !src.width || !src.height) return null;
  const m = l.mask;
  if (!m?.canvas || m.disabled) return src;
  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const g = out.getContext("2d")!;
  g.drawImage(src, 0, 0);
  // the mask is greyscale: white = keep. Turn it into alpha, then cut the layer with it.
  const mk = document.createElement("canvas");
  mk.width = src.width;
  mk.height = src.height;
  const mg = mk.getContext("2d")!;
  const outside = (m.defaultColor ?? 0) > 127;
  if (outside) {
    mg.fillStyle = "#fff";
    mg.fillRect(0, 0, mk.width, mk.height);
  }
  mg.drawImage(m.canvas, (m.left ?? 0) - (l.left ?? 0), (m.top ?? 0) - (l.top ?? 0));
  const d = mg.getImageData(0, 0, mk.width, mk.height);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i + 3] = d.data[i];
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
  }
  mg.putImageData(d, 0, 0);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(mk, 0, 0);
  return out;
}

/**
 * Shrinks a layer's pixels to at most 2× its size in the design (enough for sharp 2× downloads).
 * A big Photoshop file would otherwise upload 5000 px layers that make the editor slow on phones.
 */
function fitCanvas(c: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  const k = Math.min(1, (Math.max(1, w) * 2) / c.width, (Math.max(1, h) * 2) / c.height);
  if (k > 0.95) return c;
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(c.width * k));
  out.height = Math.max(1, Math.round(c.height * k));
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(c, 0, 0, out.width, out.height);
  return out;
}

/** The colour of a layer that is one fully opaque colour edge to edge (a plain box), else null. */
function solidBoxColor(c: HTMLCanvasElement): string | null {
  if (c.width < 2 || c.height < 2) return null;
  const k = Math.min(1, 128 / Math.max(c.width, c.height));
  const t = document.createElement("canvas");
  t.width = Math.max(2, Math.round(c.width * k));
  t.height = Math.max(2, Math.round(c.height * k));
  const g = t.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(c, 0, 0, t.width, t.height);
  const d = g.getImageData(0, 0, t.width, t.height).data;
  const r = d[0], gr = d[1], b = d[2];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 250) return null; // see-through somewhere: not a plain box
    if (Math.abs(d[i] - r) + Math.abs(d[i + 1] - gr) + Math.abs(d[i + 2] - b) > 12) return null;
  }
  const hex = (v: number) => v.toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(gr)}${hex(b)}`;
}

const BLEND: Record<string, GlobalCompositeOperation> = {
  multiply: "multiply", screen: "screen", overlay: "overlay", darken: "darken", lighten: "lighten",
  "color dodge": "color-dodge", "color burn": "color-burn", "hard light": "hard-light", "soft light": "soft-light",
  difference: "difference", exclusion: "exclusion", hue: "hue", saturation: "saturation", color: "color", luminosity: "luminosity",
};

/** Base layer + the layers clipped to it, drawn into one image (clipped pixels only show where the base has pixels). */
function bakeClipGroup(base: Layer, clipped: Layer[]): HTMLCanvasElement | null {
  const b = maskedCanvas(base);
  if (!b) return null;
  const out = document.createElement("canvas");
  out.width = b.width;
  out.height = b.height;
  const g = out.getContext("2d")!;
  g.drawImage(b, 0, 0);
  for (const c of clipped) {
    const cc = maskedCanvas(c);
    if (!cc) continue;
    g.globalAlpha = c.opacity ?? 1;
    g.globalCompositeOperation = "source-atop";
    // blend modes inside a clip are approximated with the closest canvas mode
    const mode = BLEND[c.blendMode ?? ""];
    if (mode) {
      const tmp = document.createElement("canvas");
      tmp.width = out.width;
      tmp.height = out.height;
      const tg = tmp.getContext("2d")!;
      tg.drawImage(out, 0, 0);
      tg.globalCompositeOperation = mode;
      tg.globalAlpha = c.opacity ?? 1;
      tg.drawImage(cc, (c.left ?? 0) - (base.left ?? 0), (c.top ?? 0) - (base.top ?? 0));
      g.globalAlpha = 1;
      g.drawImage(tmp, 0, 0);
    } else {
      g.drawImage(cc, (c.left ?? 0) - (base.left ?? 0), (c.top ?? 0) - (base.top ?? 0));
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  return out;
}

export async function importPsd(file: File, formatKey: string, upload: UploadFn, progress: ProgressFn): Promise<{ doc: DesignDoc; report: ImportReport }> {
  progress("Reading the Photoshop file…", 0.02);
  await fetchFontList(); // so fonts like Allura or Caveat are recognised
  const { readPsd } = await import("ag-psd");
  const psd: Psd = readPsd(await file.arrayBuffer(), { skipThumbnail: true, skipCompositeImageData: false });
  const W = psd.width, H = psd.height;
  const size = targetSize(W, H, formatKey);
  const s = size.width / W; // file px → design px
  const items: ReportItem[] = [];
  const warnings = new Set<string>();
  const elements: DesignElement[] = [];
  let background: Background = { type: "solid", color: "#FFFFFF" };

  // flatten to drawing order (bottom → top), keeping group opacity and names
  type Flat = { l: Layer; opacity: number; groupId?: string; path: string };
  const flat: Flat[] = [];
  const walk = (list: Layer[] | undefined, opacity: number, groupId: string | undefined, path: string) => {
    for (const l of list ?? []) {
      if (!visible(l)) continue;
      const name = l.name ?? "Layer";
      if (l.children) {
        if (l.blendMode && l.blendMode !== "pass through" && l.blendMode !== "normal") warnings.add(`Group “${name}” uses the “${l.blendMode}” blend mode, which the editor can't show; its layers are imported normally.`);
        walk(l.children, opacity * (l.opacity ?? 1), groupId ?? (l.children.length > 1 ? newId("g") : undefined), `${path}${name} › `);
      } else flat.push({ l, opacity: opacity * (l.opacity ?? 1), groupId, path });
    }
  };
  walk(psd.children, 1, undefined, "");
  if (!flat.length && psd.canvas) {
    // a flat image saved as PSD: one picture, nothing editable
    flat.push({ l: { name: "Image", left: 0, top: 0, right: W, bottom: H, canvas: psd.canvas }, opacity: 1, path: "" });
    warnings.add("This PSD has no layers (it was flattened), so it imports as one picture.");
  }

  const total = flat.length;
  for (let i = 0; i < flat.length; i++) {
    const { l, opacity, groupId, path } = flat[i];
    const name = l.name ?? "Layer";
    progress(`Layer ${i + 1} of ${total}: ${name}`, 0.05 + (0.9 * i) / Math.max(1, total));
    if (l.clipping) continue; // drawn together with its base layer below
    const clipped: Layer[] = [];
    for (let j = i + 1; j < flat.length && flat[j].l.clipping; j++) clipped.push(flat[j].l);

    if (l.adjustment) {
      items.push({ name, kind: "skipped", note: "Adjustment layer (colour correction) — not supported" });
      warnings.add("Adjustment layers (curves, hue/saturation…) are skipped. Merge them into the photo in Photoshop if they matter.");
      continue;
    }
    if (!hasBox(l) && !l.text) continue;
    const box = { x: (l.left ?? 0) * s, y: (l.top ?? 0) * s, w: ((l.right ?? 0) - (l.left ?? 0)) * s, h: ((l.bottom ?? 0) - (l.top ?? 0)) * s };
    if (l.blendMode && !["normal", "pass through"].includes(l.blendMode) && !clipped.length)
      warnings.add(`Layer “${name}” uses the “${l.blendMode}” blend mode; it's imported as normal, so it may look different.`);

    // ---------- text ----------
    if (l.text && !clipped.length) {
      const t = l.text;
      const run = t.styleRuns?.[0]?.style ?? {};
      const st = { ...t.style, ...run };
      const tr = t.transform ?? [1, 0, 0, 1, 0, 0];
      const sy = Math.hypot(tr[2], tr[3]) || 1;
      const rot = (Math.atan2(tr[1], tr[0]) * 180) / Math.PI;
      const text = (t.text ?? "").replace(/\r\n?|\u0003/g, "\n").replace(/\n+$/, "");
      const fontSize = clamp((st.fontSize ?? 24) * sy * s, 4, 2000);
      const f = matchFont(st.font?.name ?? "", text, st.fauxBold ? 700 : undefined);
      if (!f.matched) warnings.add(`Font “${f.original || "unknown"}” isn't in Kalavix, so ${f.family} is used instead.`);
      const lines = Math.max(1, text.split("\n").length);
      const lineHeight = st.autoLeading === false && st.leading ? clamp((st.leading * sy * s) / fontSize, 0.6, 3) : 1.2;
      const just = t.paragraphStyle?.justification ?? "left";
      const align = just.includes("center") ? "center" : just.includes("right") ? "right" : "left";
      const letterSpacing = clamp(((st.tracking ?? 0) / 1000) * fontSize, -20, 200);
      // how wide the text will be in our font (the replacement font may be wider than the original)
      const est = Math.max(...text.split("\n").map((ln) => estimateWidth(ln, fontSize, letterSpacing, f.family)));
      // layers saved without pixels have no real bounds: place the text from its anchor point instead
      const tb = { ...box };
      if (tb.w < est * 0.5 || tb.h < fontSize * 0.3) {
        tb.w = est;
        tb.h = lines * fontSize * lineHeight;
        const ax = tr[4] * s, baseline = tr[5] * s;
        tb.x = align === "center" ? ax - est / 2 : align === "right" ? ax - est : ax;
        tb.y = baseline - fontSize * 0.85;
      }
      // Photoshop's bounds hug the letters; give the box breathing room so the text doesn't re-wrap
      const pad = fontSize * 0.15;
      let w = Math.max(tb.w * 1.06, est * 1.08) + pad * 2;
      let x = align === "center" ? tb.x + tb.w / 2 - w / 2 : align === "right" ? tb.x + tb.w + pad - w : tb.x - pad;
      if (t.shapeType === "box" && t.boxBounds) {
        const bw = ((t.boxBounds[2] ?? 0) - (t.boxBounds[0] ?? 0)) * Math.hypot(tr[0], tr[1]) * s;
        if (bw > w) {
          if (align === "center") x -= (bw - w) / 2;
          else if (align === "right") x -= bw - w;
          w = bw;
        }
      }
      const h = Math.max(tb.h + pad * 2, lines * fontSize * lineHeight);
      const fx = l.effects;
      const stroke = fx?.stroke?.find((e) => e.enabled !== false && e.fillType !== "gradient");
      const shadow = fx?.dropShadow?.find((e) => e.enabled !== false);
      const ang = (((shadow?.angle ?? 120) + 180) * Math.PI) / 180;
      const fill = toHex(st.fillColor);
      elements.push(tidy({
        id: newId("t"), name, type: "text", text: text || " ",
        x, y: tb.y + tb.h / 2 - h / 2, width: w, height: h, rotation: Math.abs(rot) > 0.5 ? rot : 0, opacity: clamp(opacity, 0, 1),
        fontFamily: f.family, fontSize: Math.round(fontSize * 10) / 10, fontWeight: f.weight, italic: f.italic || !!st.fauxItalic || undefined,
        underline: st.underline || undefined, fill: { type: "solid", color: fill }, align, verticalAlign: "middle",
        lineHeight: Math.round(lineHeight * 100) / 100, letterSpacing,
        uppercase: st.fontCaps === 2 || undefined, groupId, role: textRole(name, text),
        stroke: stroke ? { color: toHex(stroke.color), width: clamp(units(stroke.size) * s, 0, 200) } : undefined,
        shadow: shadow
          ? { color: toHex(shadow.color) + Math.round(clamp(shadow.opacity ?? 0.75, 0, 1) * 255).toString(16).padStart(2, "0"), blur: clamp(units(shadow.size) * s, 0, 200), offsetX: Math.cos(ang) * units(shadow.distance) * s * -1, offsetY: Math.sin(ang) * units(shadow.distance) * s }
          : undefined,
      }));
      items.push({ name: path + name, kind: "text", note: `${f.family} ${f.weight}${f.matched ? "" : ` (was ${f.original})`}` });
      continue;
    }

    // ---------- simple vector shapes ----------
    const origin = l.vectorOrigination?.keyDescriptorList?.[0];
    const vf = l.vectorFill;
    if (!clipped.length && !l.mask && origin && vf && vf.type === "color" && [1, 2, 5].includes(origin.keyOriginType ?? 0) && !l.effects?.dropShadow?.length) {
      const bb = origin.keyOriginShapeBoundingBox;
      const sx = bb ? units(bb.left) * s : box.x, sy2 = bb ? units(bb.top) * s : box.y;
      const sw = bb ? (units(bb.right) - units(bb.left)) * s : box.w, sh = bb ? (units(bb.bottom) - units(bb.top)) * s : box.h;
      const fullBg = sx <= 1 && sy2 <= 1 && sw >= size.width - 2 && sh >= size.height - 2 && origin.keyOriginType === 1 && opacity >= 0.99;
      if (fullBg && !elements.length) {
        background = { type: "solid", color: toHex(vf.color) };
        items.push({ name: path + name, kind: "background", note: "Solid colour" });
        continue;
      }
      const r = origin.keyOriginRRectRadii;
      const vs = l.vectorStroke;
      elements.push(tidy({
        id: newId("s"), name, type: "shape", shape: origin.keyOriginType === 5 ? "ellipse" : "rect",
        x: sx, y: sy2, width: sw, height: sh, rotation: 0, opacity: clamp(opacity, 0, 1), groupId,
        fill: { type: "solid", color: toHex(vf.color) }, cornerRadius: r ? units(r.topLeft) * s : 0,
        stroke: vs?.strokeEnabled && vs.content?.type === "color" ? { color: toHex(vs.content.color), width: clamp(units(vs.lineWidth) * s, 0, 200) } : undefined,
      }));
      items.push({ name: path + name, kind: "shape", note: origin.keyOriginType === 5 ? "Ellipse" : "Rectangle" });
      continue;
    }

    // ---------- pixels (photos, smart objects, other vectors) ----------
    const canvas = clipped.length ? bakeClipGroup(l, clipped) : maskedCanvas(l);
    if (!canvas) {
      items.push({ name: path + name, kind: "skipped", note: "Empty layer" });
      continue;
    }
    if (l.effects && Object.keys(l.effects).some((k) => k !== "disabled" && k !== "scale")) warnings.add(`Layer effects on “${name}” (shadow, glow, bevel…) are not carried over for picture layers.`);
    const isBg = !elements.length && box.x <= 1 && box.y <= 1 && box.w >= size.width - 2 && box.h >= size.height - 2 && opacity >= 0.99;
    // a plain one-colour box drawn as pixels: make it a shape so its colour can be changed
    const solid = solidBoxColor(canvas);
    if (solid) {
      if (isBg) {
        background = { type: "solid", color: solid };
        items.push({ name: path + name, kind: "background", note: "Solid colour" });
      } else {
        elements.push(tidy({ id: newId("s"), name, type: "shape", shape: "rect", x: box.x, y: box.y, width: box.w, height: box.h, rotation: 0, opacity: clamp(opacity, 0, 1), groupId, fill: { type: "solid", color: solid }, cornerRadius: 0 }));
        items.push({ name: path + name, kind: "shape", note: "Rectangle (from a plain colour layer)" });
      }
      continue;
    }
    const url = await upload(await canvasToBlob(fitCanvas(canvas, box.w, box.h)), `${name.slice(0, 40) || "layer"}.png`);
    if (isBg) {
      background = { type: "image", src: url };
      items.push({ name: path + name, kind: "background", note: "Picture background" });
      continue;
    }
    const logo = isLogoName(name);
    elements.push(tidy({
      id: newId("i"), name, type: "image", src: url, x: box.x, y: box.y, width: box.w, height: box.h, rotation: 0,
      opacity: clamp(opacity, 0, 1), cornerRadius: 0, groupId,
      placeholder: logo || isPhotoSlotName(name) || undefined, role: logo ? "brand.logo" : undefined,
    }));
    items.push({ name: path + name, kind: "image", note: clipped.length ? `With ${clipped.length} clipped layer${clipped.length > 1 ? "s" : ""}` : l.placedLayer ? "Smart object" : undefined });
  }

  if (elements.length > 500) throw new Error(`This file has ${elements.length} layers; the editor allows 500. Merge some layers in Photoshop and try again.`);
  progress("Done", 1);
  const doc: DesignDoc = { schemaVersion: DESIGN_SCHEMA_VERSION, width: size.width, height: size.height, pages: [{ id: newId("p"), background, elements }] };
  return { doc, report: { items, warnings: [...warnings], sourceWidth: W, sourceHeight: H } };
}
