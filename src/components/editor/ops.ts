"use client";
import { nanoid } from "nanoid";
import type { BrandRole, DesignDoc, DesignElement, Fill, ShapeElement, TextElement } from "@/lib/design/types";
import { MOTIFS, type MotifKey } from "@/lib/design/motifs";
import type { Badge } from "@/lib/design/badges";
import { LOTTIE_PACK } from "@/lib/design/lottie-pack";
import { lottiePoster, type LottieSpec } from "./lottie";
import { lum } from "@/lib/design/generator";
import { useEditor } from "./store";

/** Readable default ink for the current page background. */
export function inkFor(doc: DesignDoc, pageIndex = 0): string {
  const bg = doc.pages[pageIndex]?.background;
  const c = !bg || bg.type === "image" ? "#ffffff" : bg.type === "solid" ? bg.color : bg.stops[0].color;
  if (bg?.type === "image") return "#FFFFFF";
  try {
    return lum(c) < 0.45 ? "#FFFFFF" : "#101828";
  } catch {
    return "#101828";
  }
}

export type BrandKit = {
  id: string;
  name: string;
  businessName?: string | null;
  tagline?: string | null;
  logoUrl?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  website?: string | null;
  email?: string | null;
  address?: string | null;
  colors: string[];
  fonts: { heading?: string; body?: string };
  socials: Record<string, string | undefined>;
  isDefault?: boolean;
};

const id = () => nanoid(10);
const solid = (color: string): Fill => ({ type: "solid", color });

/* ---------- factories (sizes are relative to the page) ---------- */

export function textEl(doc: DesignDoc, kind: "heading" | "subheading" | "body" | "hindi", overridesIn: Partial<TextElement> & { pageIndexHint?: number } = {}): TextElement {
  const { pageIndexHint, ...overrides } = overridesIn;
  const W = doc.width;
  const base = Math.min(doc.width, doc.height);
  const preset = {
    heading: { text: "Add a heading", fontSize: base * 0.085, fontWeight: 800, fontFamily: "Bricolage Grotesque" },
    subheading: { text: "Add a subheading", fontSize: base * 0.05, fontWeight: 600, fontFamily: "Poppins" },
    body: { text: "Add a little bit of body text", fontSize: base * 0.032, fontWeight: 400, fontFamily: "Inter" },
    hindi: { text: "यहाँ अपना शीर्षक लिखें", fontSize: base * 0.07, fontWeight: 700, fontFamily: "Baloo 2" },
  }[kind];
  const width = W * 0.8;
  const height = preset.fontSize * 1.25 * (kind === "body" ? 2 : 1.2);
  return {
    id: id(),
    type: "text",
    name: kind === "hindi" ? "Hindi heading" : kind[0].toUpperCase() + kind.slice(1),
    x: (W - width) / 2,
    y: (doc.height - height) / 2,
    width,
    height,
    rotation: 0,
    opacity: 1,
    ...preset,
    fill: solid(inkFor(doc, pageIndexHint ?? useEditor.getState().pageIndex)),
    align: "center",
    verticalAlign: "middle",
    lineHeight: 1.2,
    letterSpacing: 0,
    ...overrides,
  };
}

export function shapeEl(doc: DesignDoc, shape: ShapeElement["shape"], color = "#7955E9", extra: Partial<ShapeElement> = {}): ShapeElement {
  const s = Math.min(doc.width, doc.height) * 0.3;
  const isLine = shape === "line";
  const w = isLine ? s * 1.4 : shape === "arrow" ? s * 1.3 : s;
  const h = isLine ? Math.max(4, s * 0.03) : shape === "arrow" ? s * 0.6 : s;
  return {
    id: id(),
    type: "shape",
    name: shape[0].toUpperCase() + shape.slice(1),
    shape,
    x: (doc.width - w) / 2,
    y: (doc.height - h) / 2,
    width: w,
    height: h,
    rotation: 0,
    opacity: 1,
    fill: solid(color),
    cornerRadius: 0,
    ...(shape === "star" ? { points: 5, innerRatio: 0.45 } : {}),
    ...(shape === "polygon" ? { sides: 6 } : {}),
    ...extra,
  };
}

/** "fluent-emoji:wrapped-gift" → "Wrapped gift" (the name shown in Layers and the panel title). */
export const iconLabel = (icon: string) => {
  const n = (icon.split(":")[1] ?? icon).replace(/[-_]+/g, " ").trim();
  return n ? n[0].toUpperCase() + n.slice(1) : icon;
};

export function iconEl(doc: DesignDoc, icon: string, color = "#7955E9"): DesignElement {
  const s = Math.min(doc.width, doc.height) * 0.18;
  return { id: id(), type: "icon", name: iconLabel(icon), icon, color, x: (doc.width - s) / 2, y: (doc.height - s) / 2, width: s, height: s, rotation: 0, opacity: 1 };
}

export function imageEl(doc: DesignDoc, src: string, natural?: { width?: number | null; height?: number | null }, extra: Partial<DesignElement> = {}): DesignElement {
  const ratio = natural?.width && natural?.height ? natural.width / natural.height : 1;
  const maxW = doc.width * 0.6;
  const maxH = doc.height * 0.6;
  let w = maxW;
  let h = w / ratio;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  return { id: id(), type: "image", name: "Image", src, x: (doc.width - w) / 2, y: (doc.height - h) / 2, width: w, height: h, rotation: 0, opacity: 1, cornerRadius: 0, ...extra } as DesignElement;
}

/** A motif (or badge) becomes a group of recolourable path shapes, plus editable label text for badges. */
export function motifEls(doc: DesignDoc, key: MotifKey | Badge, color = "#7955E9"): DesignElement[] {
  const m: Badge = typeof key === "string" ? MOTIFS[key] : key;
  const s = Math.min(doc.width, doc.height) * (m.label ? 0.4 : 0.32);
  const x = (doc.width - s) / 2;
  const y = (doc.height - s) / 2;
  const g = nanoid(8);
  const grouped = m.layers.length + (m.label ? 1 : 0) > 1;
  const els: DesignElement[] = m.layers.map((l, i) => ({
    id: id(),
    type: "shape" as const,
    name: `${m.name} ${i + 1}`,
    shape: "path" as const,
    path: l.path,
    pathBox: m.box,
    x,
    y,
    width: s,
    height: s,
    rotation: 0,
    opacity: l.opacity ?? 1,
    fill: solid(l.color ?? color),
    cornerRadius: 0,
    groupId: grouped ? g : undefined,
  }));
  if (m.label) {
    const k = s / m.box;
    const L = m.label;
    els.push(
      textEl(doc, "heading", {
        name: `${m.name} text`,
        text: L.text,
        x: x + L.x * k,
        y: y + L.y * k,
        width: L.w * k,
        height: L.h * k,
        fontSize: L.size * k,
        fontFamily: L.font,
        fontWeight: L.weight,
        fill: solid(L.color),
        align: "center",
        verticalAlign: "middle",
        lineHeight: 1.05,
        autoFit: true,
        groupId: g,
      }),
    );
  }
  return els;
}

/** An animated (Lottie) sticker: an image element whose src is a still poster frame. */
export async function lottieEl(doc: DesignDoc, spec: LottieSpec): Promise<DesignElement | null> {
  const poster = await lottiePoster(spec);
  if (!poster) return null;
  const s = Math.min(doc.width, doc.height) * 0.4;
  const name = LOTTIE_PACK.find((p) => p.key === spec.pack)?.name ?? "Animated sticker";
  return { id: id(), type: "image", name, src: poster, lottie: spec, x: (doc.width - s) / 2, y: (doc.height - s) / 2, width: s, height: s, rotation: 0, opacity: 1, cornerRadius: 0 } as DesignElement;
}

/* ---------- brand autofill ---------- */

export function brandValue(kit: BrandKit, role: BrandRole): string | null | undefined {
  switch (role) {
    case "brand.name":
      return kit.businessName;
    case "brand.tagline":
      return kit.tagline;
    case "brand.phone":
      return kit.phone;
    case "brand.whatsapp":
      return kit.whatsapp || kit.phone;
    case "brand.website":
      return kit.website;
    case "brand.email":
      return kit.email;
    case "brand.address":
      return kit.address;
    case "brand.social": {
      const s = kit.socials ?? {};
      const first = Object.entries(s).find(([, v]) => v);
      return first ? `@${String(first[1]).replace(/^@/, "")}` : null;
    }
    case "brand.logo":
      return kit.logoUrl;
  }
}

/**
 * Fills every element that has a brand role with the kit's details. Text is set
 * to auto-fit so long names/addresses shrink to their box instead of overflowing.
 * Returns the new doc and how many elements changed.
 */
export function applyBrand(doc: DesignDoc, kit: BrandKit, opts: { fonts?: boolean } = {}): { doc: DesignDoc; changed: number; missing: BrandRole[] } {
  let changed = 0;
  const missing = new Set<BrandRole>();
  const pages = doc.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      let next = el;
      if (el.role) {
        const v = brandValue(kit, el.role);
        if (!v) missing.add(el.role);
        else if (el.type === "text" && el.text !== v) {
          next = { ...el, text: v, autoFit: true };
          changed++;
        } else if (el.type === "image" && el.role === "brand.logo" && el.src !== v) {
          next = { ...el, src: v, placeholder: false, crop: undefined };
          changed++;
        }
      }
      if (opts.fonts && next.type === "text" && !/devanagari|baloo|mukta|hind|tiro|yatra|rozha|khand/i.test(next.fontFamily)) {
        const isHeading = next.fontSize >= Math.min(doc.width, doc.height) * 0.06;
        const font = isHeading ? kit.fonts?.heading : kit.fonts?.body;
        if (font && font !== next.fontFamily) {
          next = { ...next, fontFamily: font } as TextElement;
          changed++;
        }
      }
      return next;
    }),
  }));
  return { doc: { ...doc, pages }, changed, missing: [...missing] };
}

/** Insert a detail as a new element when the design has no slot for it. */
export function brandTextEl(doc: DesignDoc, role: BrandRole, text: string): TextElement {
  const base = Math.min(doc.width, doc.height);
  const big = role === "brand.name";
  return textEl(doc, big ? "subheading" : "body", { text, role, autoFit: true, name: role.replace("brand.", "Brand "), fontSize: big ? base * 0.055 : base * 0.03, height: base * (big ? 0.08 : 0.05) });
}

/* ---------- magic resize ---------- */

export { resizeDoc } from "@/lib/design/resize";

/* ---------- alignment ---------- */

export function alignBox(el: DesignElement, doc: DesignDoc, how: "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom"): Partial<DesignElement> {
  switch (how) {
    case "left":
      return { x: 0 };
    case "hcenter":
      return { x: (doc.width - el.width) / 2 };
    case "right":
      return { x: doc.width - el.width };
    case "top":
      return { y: 0 };
    case "vcenter":
      return { y: (doc.height - el.height) / 2 };
    case "bottom":
      return { y: doc.height - el.height };
  }
}
