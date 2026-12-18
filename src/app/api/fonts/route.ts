import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { FONTS } from "@/lib/design/fonts";
import type { FontListItem } from "@/lib/design/google-fonts";

/**
 * Every Google Font (all are free: SIL Open Font License, Apache or Ubuntu Font Licence), from Google's public
 * font list (no key needed). Cached on disk for a week; if Google can't be reached we serve the stale copy,
 * or our own curated list as a last resort.
 */
const CACHE_FILE = path.join(process.cwd(), "storage", "font-cache", "google-fonts.json");
const MAX_AGE = 7 * 24 * 3600_000;
const SKIP = /^(Noto Color Emoji|Noto Emoji|Noto Music|Noto Znamenny|Noto Sans Symbols)/;
const CAT: Record<string, FontListItem["c"]> = { "Sans Serif": "s", Serif: "r", Display: "d", Handwriting: "h", Monospace: "m" };
const SCRIPTS = ["devanagari", "gujarati", "tamil", "bengali", "telugu", "kannada", "malayalam", "gurmukhi", "oriya"];

let memory: { at: number; list: FontListItem[] } | null = null;

type GoogleFamily = { family: string; category: string; subsets: string[]; popularity: number; fonts: Record<string, unknown> };

async function fromGoogle(): Promise<FontListItem[]> {
  const res = await fetch("https://fonts.google.com/metadata/fonts", { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Google Fonts list: ${res.status}`);
  const text = await res.text();
  const data = JSON.parse(text.slice(text.indexOf("{"))) as { familyMetadataList: GoogleFamily[] };
  return data.familyMetadataList
    .filter((f) => !SKIP.test(f.family))
    .sort((a, b) => a.popularity - b.popularity)
    .map((f) => {
      const keys = Object.keys(f.fonts);
      const w = [...new Set(keys.filter((k) => !k.endsWith("i")).map(Number))].filter((n) => n >= 100 && n <= 900).sort((a, b) => a - b);
      return {
        f: f.family,
        c: CAT[f.category] ?? "s",
        w: w.length ? w : [400],
        i: keys.some((k) => k.endsWith("i")) || undefined,
        s: f.subsets.filter((x) => SCRIPTS.includes(x)),
      };
    });
}

const curated = (): FontListItem[] =>
  FONTS.map((f) => ({
    f: f.family,
    c: f.category === "serif" ? "r" : f.category === "display" ? "d" : f.category === "script" ? "h" : "s",
    w: f.weights,
    s: f.category === "devanagari" ? ["devanagari"] : ["gujarati", "tamil", "bengali"].includes(f.category) ? [f.category] : [],
  }));

async function getList(): Promise<FontListItem[]> {
  if (memory && Date.now() - memory.at < MAX_AGE) return memory.list;
  let stale: FontListItem[] | null = null;
  try {
    const s = await stat(CACHE_FILE);
    const list = JSON.parse(await readFile(CACHE_FILE, "utf8")) as FontListItem[];
    if (Date.now() - s.mtimeMs < MAX_AGE) return (memory = { at: s.mtimeMs, list }).list;
    stale = list;
  } catch {
    /* not cached yet */
  }
  try {
    const list = await fromGoogle();
    await mkdir(path.dirname(CACHE_FILE), { recursive: true }).catch(() => undefined);
    await writeFile(CACHE_FILE, JSON.stringify(list)).catch(() => undefined);
    return (memory = { at: Date.now(), list }).list;
  } catch (e) {
    console.error("[fonts]", e);
    return stale ?? curated();
  }
}

export async function GET() {
  const fonts = await getList();
  return NextResponse.json({ fonts }, { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } });
}
