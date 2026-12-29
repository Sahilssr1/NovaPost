import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { FONTS } from "./fonts";

/**
 * Puts the Google Fonts of a drawn design inside its SVG. A picture (<img>) can't load outside files, so without this
 * the browser uses a wider font and headings run off the edge. Only the needed letters are asked for (a few KB per font),
 * and every answer is kept on disk.
 */

/** Goes into the picture addresses and ETags: raise it when the drawing changes, so browsers drop their stored copies. */
export const PREVIEW_VERSION = 2;

const DIR = path.join(process.cwd(), "storage", "icon-cache", "_fonts");
const LATIN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + "₹–—‘’“”•…·×°©®½";
const DEVANAGARI = /[\u0900-\u097F]/;
const HINDI_FALLBACK = "Noto Sans Devanagari";
// a current browser name: Google then answers with woff2, the smallest file type
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const unescape = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// a page of templates asks for many fonts at once: at most 8 downloads at a time
let running = 0;
const waiting: (() => void)[] = [];
async function slot<T>(job: () => Promise<T>): Promise<T> {
  if (running >= 8) await new Promise<void>((r) => waiting.push(r));
  running++;
  try {
    return await job();
  } finally {
    running--;
    waiting.shift()?.();
  }
}
const get = (url: string) => fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });

/** Weights the font really has, nearest to the ones used. */
function weightsOf(family: string, used: number[]) {
  const has = FONTS.find((f) => f.family === family)?.weights;
  const near = (w: number) => (has ? has.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)) : w);
  return [...new Set(used.map(near))].sort((a, b) => a - b);
}

const pending = new Map<string, Promise<string>>();
async function fontCss(family: string, weights: number[], text: string): Promise<string> {
  const key = createHash("sha1").update(`${family}|${weights.join(",")}|${text}`).digest("hex");
  const file = path.join(DIR, `${key}.css`);
  let job = pending.get(key);
  if (!job) {
    job = (async () => {
      const saved = await readFile(file, "utf8").catch(() => null);
      if (saved !== null) return saved;
      const base = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}`;
      const letters = `&text=${encodeURIComponent(text)}`;
      let r = await slot(() => get(`${base}:wght@${weights.join(";")}${letters}`));
      if (r.status === 400) r = await slot(() => get(base + letters)); // no such weight
      if (r.status === 400 || r.status === 404) return ""; // not a Google font: nothing to put in
      if (!r.ok) throw new Error(`Google Fonts answered ${r.status}`);
      let css = await r.text();
      for (const url of new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))) {
        const f = await slot(() => get(url));
        if (!f.ok) throw new Error(`Google Fonts answered ${f.status}`);
        css = css.split(url).join(`data:font/woff2;base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`);
      }
      await mkdir(DIR, { recursive: true }).catch(() => undefined);
      await writeFile(file, css).catch(() => undefined);
      return css;
    })().finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return job;
}

/**
 * `letters: "used"` asks Google for the letters of this design (templates, which are public).
 * `letters: "latin"` asks for one fixed set, so nothing a user typed is sent out; Hindi then uses the device's own font.
 * `complete` is false when a font couldn't be fetched: don't let browsers keep that picture for long.
 */
export async function embedFonts(svg: string, letters: "used" | "latin"): Promise<{ svg: string; complete: boolean }> {
  const fonts = new Map<string, { weights: Set<number>; chars: Set<string> }>();
  const add = (family: string, weight: number, chars: Iterable<string>) => {
    const f = fonts.get(family) ?? { weights: new Set<number>(), chars: new Set<string>() };
    f.weights.add(weight);
    for (const c of chars) f.chars.add(c);
    fonts.set(family, f);
  };
  for (const [, attrs, inner] of svg.matchAll(/<text\s([^>]*)>([\s\S]*?)<\/text>/g)) {
    const family = attrs.match(/font-family="'([^']+)'/)?.[1];
    if (!family) continue;
    const weight = Number(attrs.match(/font-weight="(\d+)"/)?.[1]) || 400;
    const text = unescape(inner.replace(/<[^>]*>/g, ""));
    if (letters === "latin") {
      add(unescape(family), weight, LATIN);
      continue;
    }
    add(unescape(family), weight, text);
    const hindi = [...text].filter((c) => DEVANAGARI.test(c));
    if (hindi.length && FONTS.find((f) => f.family === family)?.category !== "devanagari") add(HINDI_FALLBACK, weight, hindi);
  }
  if (!fonts.size) return { svg, complete: true };
  let complete = true;
  const css = await Promise.all(
    [...fonts].map(([family, f]) =>
      fontCss(family, weightsOf(family, [...f.weights]), [...f.chars].filter((c) => c >= " ").sort().join("")).catch(() => {
        complete = false;
        return "";
      }),
    ),
  );
  const all = css.join("\n").trim();
  if (!all) return { svg, complete };
  return { svg: svg.replace(/<svg[^>]*>/, (m) => `${m}<style>${all.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</style>`), complete };
}
