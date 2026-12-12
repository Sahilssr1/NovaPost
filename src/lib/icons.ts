import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Iconify adapter (https://iconify.design). Icons are fetched from the public
 * Iconify API and cached on disk, so the editor and previews keep working
 * offline after first use. Only open-licensed sets are offered.
 */
export const ICON_SETS: Record<string, { name: string; license: string }> = {
  ph: { name: "Phosphor", license: "MIT" },
  tabler: { name: "Tabler Icons", license: "MIT" },
  mdi: { name: "Material Design Icons", license: "APACHE-2.0" },
  lucide: { name: "Lucide", license: "ISC" },
  "material-symbols": { name: "Material Symbols", license: "APACHE-2.0" },
  "fluent-emoji-flat": { name: "Fluent Emoji Flat", license: "MIT" },
};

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
  try {
    const res = await fetch(`https://api.iconify.design/${parsed[0]}/${parsed[1]}.svg`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const svg = await res.text();
    if (!svg.startsWith("<svg")) return null;
    memory.set(name, svg);
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, svg).catch(() => undefined);
    return svg;
  } catch {
    return null;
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

export async function searchIcons(query: string, limit = 48): Promise<string[]> {
  const prefixes = Object.keys(ICON_SETS).join(",");
  const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=${limit}&prefixes=${prefixes}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Iconify search failed (${res.status})`);
  const json = (await res.json()) as { icons?: string[] };
  return json.icons ?? [];
}
