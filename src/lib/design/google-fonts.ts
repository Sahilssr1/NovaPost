/**
 * The full Google Fonts library for the editor. The list comes from /api/fonts; each font's CSS is only
 * added to the page when a design uses it (or, as a tiny "name only" subset, when it is shown in the picker).
 */
import { FONTS, FONT_FAMILIES } from "./fonts";

/** f = family · c = category (s sans, r serif, d display, h handwriting, m mono) · w = weights · i = has italics · s = Indian scripts */
export type FontListItem = { f: string; c: "s" | "r" | "d" | "h" | "m"; w: number[]; i?: boolean; s: string[] };

export const FONT_CATEGORY_LABEL: Record<FontListItem["c"], string> = { s: "Sans serif", r: "Serif", d: "Display", h: "Handwriting", m: "Monospace" };

let listPromise: Promise<FontListItem[]> | null = null;
let listCache: FontListItem[] | null = null;

export function fetchFontList(): Promise<FontListItem[]> {
  listPromise ??= fetch("/api/fonts")
    .then((r) => (r.ok ? r.json() : { fonts: [] }))
    .then((d: { fonts: FontListItem[] }) => (listCache = d.fonts ?? []))
    .catch(() => {
      listPromise = null;
      return [];
    });
  return listPromise;
}

/** The Google list if it has already loaded (call fetchFontList first), else an empty list. */
export const cachedFontList = (): FontListItem[] => listCache ?? [];

const CURATED = new Set(FONT_FAMILIES);
const fam = (f: string) => encodeURIComponent(f).replace(/%20/g, "+");

/** Weights a font comes in (our curated list first, then the Google list once it has loaded). */
export function fontWeights(family: string): number[] {
  return FONTS.find((f) => f.family === family)?.weights ?? listCache?.find((f) => f.f === family)?.w ?? [400, 700];
}

const added = new Set<string>();
function addCss(key: string, href: string) {
  if (typeof document === "undefined" || added.has(key)) return;
  added.add(key);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

/** Make a font usable on the canvas and in exports. Curated fonts are already loaded by the editor. */
export async function loadFont(family: string): Promise<void> {
  if (!family || CURATED.has(family) || typeof document === "undefined") return;
  const list = await fetchFontList();
  const item = list.find((f) => f.f === family);
  if (!item) return; // not a Google font (an uploaded or system font): leave it to the browser
  const axes = item.i
    ? `:ital,wght@${[0, 1].flatMap((it) => item.w.map((w) => `${it},${w}`)).join(";")}`
    : `:wght@${item.w.join(";")}`;
  addCss(`full:${family}`, `https://fonts.googleapis.com/css2?family=${fam(family)}${axes}&display=swap`);
  // wait so the canvas redraws with the real letters
  await Promise.all(item.w.slice(0, 3).map((w) => document.fonts.load(`${w} 24px "${family}"`).catch(() => undefined)));
}

/** A tiny file with just the letters of the font's name, for previews in the picker. */
export function loadFontPreview(family: string) {
  if (CURATED.has(family)) return;
  const letters = [...new Set(family.replace(/\s/g, ""))].join("") + " ";
  addCss(`name:${family}`, `https://fonts.googleapis.com/css2?family=${fam(family)}&text=${encodeURIComponent(letters)}&display=swap`);
}
