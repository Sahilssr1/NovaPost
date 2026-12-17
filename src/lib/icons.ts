import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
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

export async function searchIcons(query: string, limit = 48, kind?: IconKind): Promise<string[]> {
  const prefixes = setPrefixes(kind).join(",");
  const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=${limit}&prefixes=${prefixes}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Iconify search failed (${res.status})`);
  const json = (await res.json()) as { icons?: string[] };
  return json.icons ?? [];
}
