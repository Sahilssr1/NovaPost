import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { cleanQuery, fits, searchTerms } from "./design/element-topics";
import { ICON_SETS, setPrefixes, type IconKind } from "./icon-sets";

/**
 * Iconify adapter (https://iconify.design). Icons are fetched from the public
 * Iconify API and cached on disk, so the editor and previews keep working
 * offline after first use. Only open-licensed sets are offered.
 */
export { ICON_SETS };

const NAME_RE = /^([a-z0-9-]+):([a-z0-9-]+)$/;
const memory = new Map<string, string>();
const CACHE_DIR = path.join(process.cwd(), "storage", "icon-cache");

export function parseIconName(name: string): [string, string] | null {
  const m = name.match(NAME_RE);
  if (!m || !ICON_SETS[m[1]]) return null;
  return [m[1], m[2]];
}

/** Returns the raw SVG markup (uses currentColor) or null if unavailable. */
export async function getIconSvg(name: string): Promise<string | null> {
  const parsed = parseIconName(name);
  if (!parsed) return null;
  if (memory.has(name)) return memory.get(name)!;
  const file = path.join(CACHE_DIR, `${parsed[0]}__${parsed[1]}.svg`);
  try {
    const svg = await readFile(file, "utf8");
    memory.set(name, svg);
    return svg;
  } catch {
    /* not cached */
  }
  let job = inflight.get(name);
  if (!job) {
    job = queueFetch(parsed[0], parsed[1]).then(async (svg) => {
      inflight.delete(name);
      if (svg) {
        memory.set(name, svg);
        await mkdir(CACHE_DIR, { recursive: true });
        await writeFile(file, svg).catch(() => undefined);
      }
      return svg;
    });
    inflight.set(name, job);
  }
  return job;
}

/* Icons asked for at the same moment (a whole emoji grid) are fetched in one
   request per set, so Iconify's rate limit is never hit. */
const inflight = new Map<string, Promise<string | null>>();
const queues = new Map<string, Map<string, ((svg: string | null) => void)[]>>();

function queueFetch(prefix: string, icon: string): Promise<string | null> {
  return new Promise((resolve) => {
    let q = queues.get(prefix);
    if (!q) {
      q = new Map();
      queues.set(prefix, q);
      setTimeout(() => void flush(prefix), 30);
    }
    const list = q.get(icon) ?? [];
    list.push(resolve);
    q.set(icon, list);
  });
}

type IconData = { body: string; width?: number; height?: number };
type SetJson = { icons?: Record<string, IconData>; aliases?: Record<string, { parent: string }>; width?: number; height?: number };

async function flush(prefix: string) {
  const q = queues.get(prefix);
  queues.delete(prefix);
  if (!q) return;
  const names = [...q.keys()];
  for (let i = 0; i < names.length; i += 80) {
    const chunk = names.slice(i, i + 80);
    let json: SetJson | null = null;
    try {
      const res = await fetch(`https://api.iconify.design/${prefix}.json?icons=${chunk.join(",")}`, { signal: AbortSignal.timeout(8000) });
      if (res.ok) json = (await res.json()) as SetJson;
    } catch {
      json = null;
    }
    for (const n of chunk) {
      let svg: string | null = null;
      const target = json?.icons?.[n] ? n : json?.aliases?.[n]?.parent;
      const data = target ? json?.icons?.[target] : undefined;
      if (data) {
        const w = data.width ?? json?.width ?? 16;
        const h = data.height ?? json?.height ?? 16;
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 ${w} ${h}">${data.body}</svg>`;
      }
      for (const done of q.get(n) ?? []) done(svg);
    }
  }
}

export async function getIcons(names: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  await Promise.all(
    names.map(async (n) => {
      const svg = await getIconSvg(n);
      if (svg) out[n] = svg;
    }),
  );
  return out;
}

/* ---------- search ---------- */

/*
 * The names of every icon in our sets are fetched once per set, kept on disk and searched here. That way a search
 * understands Hindi, festivals and unfinished words, answers at once, and doesn't use up Iconify's limits.
 */
type NameIndex = { name: string; words: string[]; cost: number; same: string }[];
const MONTH = 30 * 86_400_000;
const lists = new Map<string, NameIndex>();

/** Drawn thinner, sharper… versions of the same icon: one normal and one filled version are enough. */
const VARIANT = /-(outline|outlined|filled|fill|bold|light|thin|duotone|rounded|sharp|off|two-tone)$/;
const SKIP: Record<string, RegExp> = {
  ph: /-(bold|light|thin|duotone)$/,
  "material-symbols": /-(rounded|sharp)$/,
  noto: /-skin-tone|-facing-right/,
  "fluent-emoji": /-(dark|light|medium|medium-dark|medium-light)$/,
  "fluent-emoji-flat": /-(dark|light|medium|medium-dark|medium-light)$/,
};
/** the filled Phosphor icons look best on posters, so they come first */
const SET_COST: Record<string, number> = { ph: 0, "material-symbols": 0.06, mdi: 0.04, tabler: 0.05, lucide: 0.05, "fluent-emoji": 0, "flat-color-icons": 0, noto: 0, "fluent-emoji-flat": 0.02 };

function buildIndex(prefix: string, names: string[]): NameIndex {
  const out: NameIndex = [];
  for (const n of names) {
    if (SKIP[prefix]?.test(n)) continue;
    let base = n;
    while (VARIANT.test(base)) base = base.replace(VARIANT, "");
    const filled = /-(fill|filled)$/.test(n);
    const cost = (SET_COST[prefix] ?? 0) + (n === base || filled ? 0 : 0.12) + (prefix === "ph" && !filled ? 0.05 : 0) + (/-off(-|$)/.test(n) ? 0.3 : 0);
    out.push({ name: `${prefix}:${n}`, words: base.split("-"), cost, same: `${prefix}:${base}` });
  }
  return out;
}

/**
 * The names come from Iconify's own npm packages on jsDelivr: Iconify's API blocks an address that asks for whole
 * lists. The small metadata file has them for most sets, otherwise they are read from the set itself.
 */
async function fetchNames(prefix: string): Promise<string[]> {
  // the 3D emoji have the same names as the flat ones (their own file is huge)
  const from = prefix === "fluent-emoji" ? "fluent-emoji-flat" : prefix;
  const get = async (file: string) => {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/@iconify-json/${from}/${file}`, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return res.json();
  };
  const meta = (await get("metadata.json")) as { categories?: Record<string, string[]> };
  const names = [...new Set(Object.values(meta.categories ?? {}).flat())];
  if (names.length) return names;
  const set = (await get("icons.json")) as { icons?: Record<string, { hidden?: boolean }> };
  return Object.entries(set.icons ?? {}).filter(([, v]) => !v.hidden).map(([k]) => k);
}

/** `online`: may ask the internet; otherwise only what is in memory or on disk (an old list is better than none). */
async function loadList(prefix: string, online: boolean): Promise<NameIndex | null> {
  const known = lists.get(prefix);
  if (known) return known;
  const file = path.join(CACHE_DIR, `_names__${prefix}.json`);
  const saved = await readFile(file, "utf8").then((t) => JSON.parse(t) as { at: number; names: string[] }).catch(() => null);
  const use = (names: string[]) => {
    const index = buildIndex(prefix, names);
    lists.set(prefix, index);
    return index;
  };
  if (saved?.names.length && Date.now() - saved.at < MONTH) return use(saved.names);
  if (online) {
    try {
      const names = await fetchNames(prefix);
      if (names.length) {
        await mkdir(CACHE_DIR, { recursive: true });
        await writeFile(file, JSON.stringify({ at: Date.now(), names })).catch(() => undefined);
        return use(names);
      }
    } catch (e) {
      console.warn(`[icons] name list for ${prefix} not loaded:`, (e as Error).message);
    }
  }
  return saved?.names.length ? use(saved.names) : null;
}

let loading: Promise<void> | null = null;
let failedAt = 0;
/** Gets the name lists in the background: from disk, and what is missing from the internet. After a failure it waits five minutes. */
export function loadIconNames(): Promise<void> {
  loading ??= (async () => {
    const order = [...setPrefixes("sticker"), ...setPrefixes("emoji"), ...setPrefixes("icon")];
    for (const p of order) await loadList(p, false);
    if (Date.now() - failedAt < 5 * 60_000) return;
    for (const p of order) if (!lists.has(p) && !(await loadList(p, true))) failedAt = Date.now();
  })().finally(() => {
    loading = null;
  });
  return loading;
}
/** the lists that are on disk are there straight away; the others follow */
const ready = async () => {
  const all = Object.keys(ICON_SETS);
  if (all.every((p) => lists.has(p))) return;
  for (const p of all) if (!lists.has(p)) await loadList(p, false);
  if (all.some((p) => !lists.has(p))) void loadIconNames();
};

/** Iconify's own search, until the names of a set are here. */
const asked = new Map<string, string[]>();
async function askIconify(term: string, prefixes: string[]): Promise<string[]> {
  const key = `${term}|${prefixes.join()}`;
  const known = asked.get(key);
  if (known) return known;
  const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(term)}&limit=64&prefixes=${prefixes.join(",")}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Iconify search failed (${res.status})`);
  const names = ((await res.json()) as { icons?: string[] }).icons ?? [];
  if (asked.size > 400) asked.clear();
  asked.set(key, names);
  return names;
}

export type IconResults = Record<IconKind, string[]>;
const KINDS: IconKind[] = ["sticker", "emoji", "icon"];

/** Icons, emoji and stickers for a search, best first. Understands Hindi, Hinglish and festivals. */
export async function searchIcons(query: string, limit = 60): Promise<IconResults> {
  const terms = searchTerms(cleanQuery(query));
  const out: IconResults = { icon: [], emoji: [], sticker: [] };
  if (!terms.length) return out;
  const all = Object.keys(ICON_SETS);
  await ready();

  const missing = all.filter((p) => !lists.has(p));
  if (missing.length) {
    const found = await Promise.all(terms.slice(0, 5).map((t) => askIconify(t, missing).catch(() => null)));
    if (missing.length === all.length && found.every((f) => !f)) throw new Error("Icon search is unavailable");
    const close = (n: string) => terms.some((t) => fits(n.split(":")[1].split("-"), t) > 0.55);
    for (const n of new Set(found.flatMap((f) => f ?? []).filter(close))) {
      const kind = ICON_SETS[n.split(":")[0]]?.kind;
      if (!kind || SKIP[n.split(":")[0]]?.test(n)) continue;
      out[kind].push(n);
      // the 3D set has the same names as the flat one, but Iconify's search leaves it out
      if (n.startsWith("fluent-emoji-flat:") && missing.includes("fluent-emoji")) out.sticker.push(n.replace("-flat:", ":"));
    }
  }

  for (const kind of KINDS) {
    const best = new Map<string, { name: string; score: number }>();
    for (const p of setPrefixes(kind)) {
      for (const it of lists.get(p) ?? []) {
        let score = 0;
        for (let i = 0; i < terms.length; i++) {
          // later words are only related ones: a perfect match for the 5th counts less than a fair one for the 1st
          const top = i === 0 ? 1.6 : 1 - i * 0.05;
          if (top <= score) break;
          const f = fits(it.words, terms[i]);
          // a related word must really be there: "ring" shouldn't bring "ringing"
          if (f && (i === 0 || f > 0.55)) score = Math.max(score, f * top);
        }
        if (score < 0.3) continue;
        score -= it.cost;
        const cur = best.get(it.same);
        if (!cur || cur.score < score) best.set(it.same, { name: it.name, score });
      }
    }
    const ranked = [...best.values()].sort((a, b) => b.score - a.score || a.name.length - b.name.length).map((b) => b.name);
    out[kind] = [...new Set([...ranked, ...out[kind]])].slice(0, limit);
  }
  return out;
}
