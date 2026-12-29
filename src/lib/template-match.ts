import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "./db";
import { asTier, tierRank, type Tier } from "./tiers";

/**
 * Recognises a paid template inside a design that doesn't say where it came from (e.g. copied into a blank design), so the
 * download costs what the template costs.
 *
 * Every element of a live template is remembered by its id, its "shape print" (kind, size, picture, font) and its "full
 * print" (also text and colour). A page counts as a paid template when most of that template is on it, unless a free
 * template explains the same elements just as well: many templates share one layout, and a free one must stay free.
 */
type Item = { id: string; loose: string; full: string; weight: number };
/** one page of a template */
type Entry = { id: string; tier: Tier; createdById: string | null; items: Item[]; total: number };
type Template = { at: number; tier: string; pages: Item[][] };
type Index = { templates: Map<string, Template>; entries: Entry[]; byId: Map<string, [number, number][]>; byLoose: Map<string, [number, number][]> };
type State = { index: Index | null; checked: number; loading: Promise<Index> | null };

const g = globalThis as unknown as { __kxTemplateIndex?: State };
const state = (g.__kxTemplateIndex ??= { index: null, checked: 0, loading: null });

const FRESH_MS = 5 * 60_000;
/** how much of the template must be there */
const MATCH = 0.6;
/** with fewer parts than this, look-alikes would be by chance: then only ids and the template's own pictures count */
const MIN_PARTS = 5;
const SAME_ID = 3, SAME_FULL = 2, SAME_LOOSE = 1;

type El = Record<string, unknown> & { id?: string; type?: string };
const n = (v: unknown) => Math.round(Number(v) || 0);
const code = (s: string) => createHash("sha1").update(s).digest("base64url").slice(0, 14);
/** pictures that belong to one template (made by the importer or handed in by a creator) */
const ownPicture = (src: unknown) => typeof src === "string" && /^\/uploads\/templates\/(imports|creators)\//.test(src);

function pagesOf(design: unknown): { templateId?: unknown; items: Item[] }[] {
  const pages = (design as { pages?: { templateId?: unknown; background?: El; elements?: El[] }[] } | null)?.pages;
  if (!Array.isArray(pages)) return [];
  return pages.map((p) => {
    const items: Item[] = [];
    const push = (id: unknown, loose: string, rest: string, weight = 1) => items.push({ id: typeof id === "string" ? id : "", loose: code(loose), full: code(`${loose}|${rest}`), weight });
    if (ownPicture(p?.background?.src)) push("", `own|${p.background!.src}`, "", 3);
    for (const e of Array.isArray(p?.elements) ? p.elements : []) {
      const size = `${n(e.width)}x${n(e.height)}@${n(e.rotation)}`;
      const colour = JSON.stringify(e.fill ?? e.color ?? "");
      if (e.type === "image" && ownPicture(e.src)) push(e.id, `own|${e.src}`, "", 3);
      else if (e.type === "image") push(e.id, `image|${e.src}|${size}`, String(e.tint ?? ""));
      else if (e.type === "text") push(e.id, `text|${e.fontFamily}|${n(e.fontSize)}|${size}`, `${e.text}|${colour}`);
      else if (e.type === "icon") push(e.id, `icon|${e.icon}|${size}`, colour);
      else push(e.id, `shape|${e.shape}|${e.path ?? ""}|${size}`, colour);
    }
    return { templateId: p?.templateId, items };
  });
}

const add = (m: Map<string, [number, number][]>, k: string, v: [number, number]) => {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
};

async function load(): Promise<Index> {
  const rows = await prisma.template.findMany({ where: { status: { in: ["PUBLISHED", "ARCHIVED"] } }, select: { id: true, tier: true, isPremium: true, createdById: true, updatedAt: true } });
  const old = state.index?.templates;
  // only new and changed templates are read again, a few at a time
  const changed = rows.filter((r) => old?.get(r.id)?.at !== r.updatedAt.getTime());
  if (state.index && !changed.length && rows.length === old?.size) return state.index;
  const read = new Map<string, Item[][]>();
  for (let i = 0; i < changed.length; i += 50) {
    const part = await prisma.template.findMany({ where: { id: { in: changed.slice(i, i + 50).map((r) => r.id) } }, select: { id: true, design: true } });
    for (const t of part) read.set(t.id, pagesOf(t.design).map((p) => p.items));
  }
  const index: Index = { templates: new Map(), entries: [], byId: new Map(), byLoose: new Map() };
  for (const r of rows) {
    const pages = read.get(r.id) ?? old?.get(r.id)?.pages ?? [];
    const tier = asTier(r.tier, r.isPremium);
    index.templates.set(r.id, { at: r.updatedAt.getTime(), tier, pages });
    for (const items of pages) {
      if (!items.length) continue;
      const t = index.entries.push({ id: r.id, tier, createdById: r.createdById, items, total: items.reduce((a, x) => a + x.weight, 0) }) - 1;
      items.forEach((x, i) => {
        if (x.id) add(index.byId, x.id, [t, i]);
        if (x.weight > 1 || items.length >= MIN_PARTS) add(index.byLoose, x.loose, [t, i]);
      });
    }
  }
  return index;
}

async function getIndex(): Promise<Index> {
  if (state.index && Date.now() - state.checked < FRESH_MS) return state.index;
  state.loading ??= load()
    .then((index) => {
      state.index = index;
      state.checked = Date.now();
      return index;
    })
    .finally(() => {
      state.loading = null;
    });
  return state.loading;
}

/** For one template page: which of our elements stand for which of its parts, and how sure that is. */
type Found = { parts: Set<number>; ours: Map<number, number> };

function paidOnPage(index: Index, mine: Item[], noted: Set<unknown>, userId: string): Entry | null {
  const found = new Map<number, Found>();
  const take = (t: number, part: number, our: number, score: number) => {
    let f = found.get(t);
    if (!f) found.set(t, (f = { parts: new Set(), ours: new Map() }));
    if (f.parts.has(part) || f.ours.has(our)) return;
    f.parts.add(part);
    // a page that says it comes from this template needs no other proof
    f.ours.set(our, noted.has(index.entries[t].id) ? SAME_ID : score);
  };
  // the surest matches first, so a look-alike never takes the place of the real one
  mine.forEach((e, our) => e.id && index.byId.get(e.id)?.forEach(([t, i]) => take(t, i, our, SAME_ID)));
  mine.forEach((e, our) => index.byLoose.get(e.loose)?.forEach(([t, i]) => index.entries[t].items[i].full === e.full && take(t, i, our, SAME_FULL)));
  mine.forEach((e, our) => index.byLoose.get(e.loose)?.forEach(([t, i]) => take(t, i, our, SAME_LOOSE)));

  const costsNothing = (e: Entry) => tierRank(e.tier) === 0 || e.createdById === userId;
  const free = [...found].filter(([t]) => costsNothing(index.entries[t])).map(([, f]) => f.ours);
  let best: { entry: Entry; share: number } | null = null;
  for (const [t, f] of found) {
    const entry = index.entries[t];
    if (costsNothing(entry)) continue;
    const share = [...f.parts].reduce((a, i) => a + entry.items[i].weight, 0) / entry.total;
    if (share < MATCH) continue;
    if (best && (tierRank(best.entry.tier) - tierRank(entry.tier) || best.share - share) >= 0) continue;
    const sure = [...f.ours.values()].reduce((a, b) => a + b, 0);
    if (free.some((ours) => [...f.ours.keys()].reduce((a, our) => a + (ours.get(our) ?? 0), 0) >= sure)) continue;
    best = { entry, share };
  }
  return best?.entry ?? null;
}

/** The highest paid template found on the pages of this design, or null. A person's own templates don't count for them. */
export async function paidTemplateInside(design: { templateId: string | null; data: unknown }, userId: string): Promise<{ templateId: string; tier: Tier } | null> {
  const pages = pagesOf(design.data).filter((p) => p.items.length);
  if (!pages.length) return null;
  const index = await getIndex();
  let best: Entry | null = null;
  for (const p of pages) {
    const e = paidOnPage(index, p.items, new Set([p.templateId, design.templateId]), userId);
    if (e && (!best || tierRank(e.tier) > tierRank(best.tier))) best = e;
  }
  return best && { templateId: best.id, tier: best.tier };
}
