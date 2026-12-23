/**
 * Shared helpers for the PSD / SVG template importer (runs in the admin's browser).
 * Both importers turn a design file into a DesignDoc: text stays editable text, simple shapes become shapes,
 * everything else becomes images uploaded to our storage.
 */
import { FONTS } from "../fonts";
import { cachedFontList } from "../google-fonts";
import { FORMATS } from "../formats";
import type { BrandRole, DesignElement } from "../types";

export type UploadFn = (blob: Blob, name: string) => Promise<string>;
export type ProgressFn = (message: string, fraction?: number) => void;

export type ReportItem = { name: string; kind: "text" | "image" | "shape" | "art" | "background" | "skipped"; note?: string };
export type ImportReport = { items: ReportItem[]; warnings: string[]; sourceWidth: number; sourceHeight: number };

/** Uploads a file made by the importer; returns its URL. */
export const uploadImportAsset: UploadFn = async (blob, name) => {
  const fd = new FormData();
  fd.append("file", blob, name);
  const res = await fetch("/api/admin/import/asset", { method: "POST", body: fd });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.url) throw new Error(data?.error?.message ?? data?.message ?? `Upload failed (${res.status})`);
  return data.url as string;
};

let counter = 0;
export const newId = (p = "el") => `${p}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");
export const rgbHex = (r: number, g: number, b: number) => `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();

/** CSS colour string (rgb()/rgba()/#hex/name) → #RRGGBB, or null for none/transparent. */
export function cssToHex(c: string | null | undefined): string | null {
  if (!c || c === "none" || c === "transparent") return null;
  const m = c.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)/i);
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
    return rgbHex(+m[1], +m[2], +m[3]);
  }
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toUpperCase();
  if (/^#[0-9a-f]{6}/i.test(c)) return c.slice(0, 7).toUpperCase();
  return null;
}

// ---------- fonts ----------
// what may follow a family name in a PSD font name ("Regular", "SemiBoldItalic", "MT", "Std"…)
const STYLE_REST = /^(regular|normal|roman|book|italic|oblique|thin|hairline|extra|ultra|semi|demi|light|medium|bold|black|heavy|condensed|expanded|mt|std|pro|ot|\d)*$/;
const WEIGHT_WORDS: [RegExp, number][] = [
  [/thin|hairline/i, 100], [/extra ?light|ultra ?light/i, 200], [/light/i, 300], [/medium/i, 500],
  [/semi ?bold|demi ?bold/i, 600], [/extra ?bold|ultra ?bold/i, 800], [/black|heavy/i, 900], [/bold/i, 700],
];

/**
 * Matches a font name from a PSD ("Poppins-SemiBold") or SVG ("'Poppins', sans-serif") to one of our fonts.
 * Unknown fonts fall back to Poppins (Latin) or Mukta (Hindi) and are reported, so staff can fix them.
 */
export function matchFont(raw: string, text: string, weightHint?: number): { family: string; weight: number; italic: boolean; matched: boolean; original: string } {
  const original = (raw || "").split(",")[0].replace(/["']/g, "").trim();
  const flat = original.replace(/[-_]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
  const italic = /italic|oblique/i.test(flat);
  let weight = weightHint && weightHint >= 100 ? weightHint : 400;
  if (!weightHint || weightHint === 400) for (const [re, w] of WEIGHT_WORDS) if (re.test(flat)) { weight = w; break; }
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const k = key(flat);
  // longest family name that the font name starts with (so "Baloo 2" beats "Baloo")
  const found = [...FONTS].sort((a, b) => b.family.length - a.family.length).find((f) => k.startsWith(key(f.family)));
  const hindi = /[ऀ-ॿ]/.test(text);
  const snap = (weights: number[]) => weights.reduce((best, x) => (Math.abs(x - weight) < Math.abs(best - weight) ? x : best), weights[0]);
  if (!found) {
    // not one of our built-in fonts: try the full Google Fonts library the editor offers (Allura, Satisfy, Caveat…).
    // Only whole names count: what follows the family must be a style word ("Allura-Regular", "CaveatBold").
    const g = [...cachedFontList()].sort((a, b) => b.f.length - a.f.length).find((f) => {
      const fk = key(f.f);
      return k.startsWith(fk) && STYLE_REST.test(k.slice(fk.length));
    });
    if (g && (!hindi || g.s.includes("devanagari"))) return { family: g.f, weight: snap(g.w), italic, matched: true, original };
  }
  const def = found ?? FONTS.find((f) => f.family === (hindi ? "Mukta" : "Poppins"))!;
  // snap to the nearest weight that font has
  return { family: def.family, weight: snap(def.weights), italic, matched: !!found && (!hindi || def.category === "devanagari"), original };
}

// ---------- roles (so "Add your business details" can fill imported templates) ----------
export function textRole(name: string, text: string): BrandRole | undefined {
  const n = `${name} ${text}`.toLowerCase();
  if (/whats ?app/.test(n)) return "brand.whatsapp";
  if (/\b(phone|mobile|call|contact no)\b/.test(n) || /(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/.test(text)) return "brand.phone";
  if (/\b(website|www\.|https?:)/.test(n) || /\b[\w-]+\.(com|in|co\.in|org|net|shop)\b/.test(text)) return "brand.website";
  if (/@[\w-]+\.\w+/.test(text) || /\bemail\b/.test(n)) return "brand.email";
  if (/\b(address|addr)\b/.test(name.toLowerCase())) return "brand.address";
  if (/\b(shop ?name|business ?name|brand ?name|company)\b/.test(name.toLowerCase())) return "brand.name";
  if (/\btag ?line\b/.test(name.toLowerCase())) return "brand.tagline";
  return undefined;
}
export const isLogoName = (name: string) => /\blogo\b/i.test(name);
export const isPhotoSlotName = (name: string) => /\b(photo|image|picture|product|placeholder|your ?(photo|image))\b/i.test(name);

// ---------- sizes ----------
/** The format whose shape is closest to the file's (used to pre-select the format). */
export function closestFormat(w: number, h: number): string {
  const r = w / h;
  return FORMATS.filter((f) => !f.video).reduce((best, f) => (Math.abs(Math.log(f.width / f.height / r)) < Math.abs(Math.log(best.width / best.height / r)) ? f : best)).key;
}

/** Target size: the format's size when the shapes match (±3%), otherwise the file's own size capped at 4000 px. */
export function targetSize(srcW: number, srcH: number, formatKey: string): { width: number; height: number } {
  const f = FORMATS.find((x) => x.key === formatKey);
  if (f && Math.abs(f.width / f.height - srcW / srcH) / (srcW / srcH) < 0.03) return { width: f.width, height: f.height };
  const s = Math.min(1, 4000 / Math.max(srcW, srcH));
  return { width: Math.max(16, Math.round(srcW * s)), height: Math.max(16, Math.round(srcH * s)) };
}

/** Rounds numbers in an element so the stored JSON stays small. */
export function tidy<T extends DesignElement>(el: T): T {
  const r = (n: number) => Math.round(n * 100) / 100;
  return { ...el, x: r(el.x), y: r(el.y), width: Math.max(1, r(el.width)), height: Math.max(1, r(el.height)), rotation: r(el.rotation ?? 0) };
}

export const canvasToBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not encode a layer image"))), "image/png"));
