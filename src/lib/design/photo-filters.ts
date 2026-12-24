import type { ImageElement } from "./types";

/**
 * Photo looks. Everything except blur is one 3×4 colour matrix, so the editor (pixels) and the SVG previews
 * (feColorMatrix) show the same colours.
 */
export type PhotoFilters = NonNullable<ImageElement["filters"]>;

/** One-tap looks: each sets the sliders below (blur is left alone). */
export const PHOTO_LOOKS: { key: string; label: string; f: PhotoFilters }[] = [
  { key: "none", label: "Original", f: {} },
  { key: "vivid", label: "Vivid", f: { contrast: 0.12, saturation: 0.4 } },
  { key: "festive", label: "Festive", f: { brightness: 0.04, contrast: 0.1, saturation: 0.35, warmth: 0.35 } },
  { key: "golden", label: "Golden", f: { brightness: 0.03, saturation: 0.1, warmth: 0.7 } },
  { key: "bright", label: "Bright", f: { brightness: 0.12, contrast: 0.05, saturation: 0.1 } },
  { key: "cool", label: "Cool", f: { contrast: 0.05, warmth: -0.5 } },
  { key: "soft", label: "Soft", f: { brightness: 0.05, contrast: -0.15, saturation: -0.1, fade: 0.25 } },
  { key: "film", label: "Film", f: { contrast: 0.1, saturation: -0.25, warmth: 0.25, fade: 0.35 } },
  { key: "drama", label: "Drama", f: { brightness: -0.05, contrast: 0.4, saturation: -0.15 } },
  { key: "vintage", label: "Vintage", f: { contrast: -0.05, sepia: 0.55, fade: 0.25 } },
  { key: "sepia", label: "Sepia", f: { sepia: 1 } },
  { key: "mono", label: "B & W", f: { contrast: 0.1, grayscale: true } },
];

type M = number[]; // 3 rows of r, g, b, offset (colours 0…1)
const mul = (a: M, b: M): M => {
  const o: M = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  return o;
};
const I: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const scale = (k: number, off: number): M => [k, 0, 0, off, 0, k, 0, off, 0, 0, k, off];
/** t = 0 leaves the picture alone, 1 applies `m` fully */
const blend = (m: M, t: number): M => m.map((v, i) => I[i] + (v - I[i]) * t);
const LUMA = [0.34, 0.5, 0.16]; // same weights the editor's black & white has always used
const GREY: M = [...LUMA, 0, ...LUMA, 0, ...LUMA, 0];
const SEPIA: M = [0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0];

/** The colour matrix for these settings, or null when they change nothing. */
export function photoMatrix(f: PhotoFilters | undefined): M | null {
  if (!f) return null;
  let m = I;
  const then = (n: M) => { m = mul(n, m); };
  if (f.brightness) then(scale(1, f.brightness));
  if (f.contrast) {
    const k = f.contrast > 0 ? 1 + f.contrast * 1.5 : 1 + f.contrast * 0.8;
    then(scale(k, 0.5 - 0.5 * k));
  }
  if (f.saturation) then(blend(GREY, -f.saturation));
  if (f.warmth) then([1 + f.warmth * 0.16, 0, 0, 0, 0, 1 + f.warmth * 0.03, 0, 0, 0, 0, 1 - f.warmth * 0.22, 0]);
  if (f.sepia) then(blend(SEPIA, f.sepia));
  if (f.grayscale) then(GREY);
  if (f.fade) then(scale(1 - f.fade * 0.35, f.fade * 0.2));
  return m === I ? null : m;
}

const KEYS = ["brightness", "contrast", "saturation", "warmth", "fade", "sepia"] as const;
/** Is this look the one in use (whatever the blur)? */
export const sameLook = (a: PhotoFilters, b: PhotoFilters) => KEYS.every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 0.001) && !!a.grayscale === !!b.grayscale;
