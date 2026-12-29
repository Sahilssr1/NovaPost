"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { FONTS } from "@/lib/design/fonts";
import { fetchFontList, FONT_CATEGORY_LABEL, loadFontPreview, type FontListItem } from "@/lib/design/google-fonts";
import { cn } from "@/lib/client";
import { Chip } from "./controls";

/** The Google font list (loads once per visit). */
export function useFontList() {
  const [list, setList] = useState<FontListItem[] | null>(null);
  useEffect(() => {
    let live = true;
    fetchFontList().then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

const OUR_PICKS = new Set(FONTS.map((f) => f.family));
const INDIAN = ["gujarati", "tamil", "bengali", "telugu", "kannada", "malayalam", "gurmukhi", "oriya"];
type Filter = "all" | "picks" | FontListItem["c"] | "hindi" | "indian";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "picks", label: "Our picks" },
  { key: "hindi", label: "Hindi" },
  { key: "indian", label: "Other Indian" },
  { key: "s", label: "Sans serif" },
  { key: "r", label: "Serif" },
  { key: "d", label: "Display" },
  { key: "h", label: "Handwriting" },
  { key: "m", label: "Mono" },
];
const PAGE = 60;

/** Button with the current font that opens the list below it (right panel). */
export function FontPicker({ value, onChange }: { value: string; onChange: (family: string, item?: FontListItem) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button
        type="button"
        aria-label="Font"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-white px-2.5 py-2 text-left text-sm hover:border-brand"
      >
        <span className="truncate" style={{ fontFamily: `"${value}"` }}>{value}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          <FontList value={value} onPick={(f, item) => { onChange(f, item); setOpen(false); }} />
        </div>
      )}
    </div>
  );
}

/** Searchable list of every Google Font, our picks first. Each name is shown in its own font. */
export function FontList({ value, onPick }: { value: string; onPick: (family: string, item?: FontListItem) => void }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const list = useFontList();
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // our picks first, then the rest of Google Fonts by popularity
  const all = useMemo(() => {
    const picks: FontListItem[] = FONTS.map((f) => list?.find((x) => x.f === f.family) ?? {
      f: f.family, c: f.category === "serif" ? "r" : f.category === "display" ? "d" : f.category === "script" ? "h" : "s", w: f.weights,
      s: f.category === "devanagari" ? ["devanagari"] : INDIAN.includes(f.category) ? [f.category] : [],
    });
    return [...picks, ...(list ?? []).filter((x) => !OUR_PICKS.has(x.f))];
  }, [list]);

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((x) => {
      if (filter === "picks" && !OUR_PICKS.has(x.f)) return false;
      if (filter === "hindi" && !x.s.includes("devanagari")) return false;
      if (filter === "indian" && !x.s.some((s) => INDIAN.includes(s))) return false;
      if (filter.length === 1 && x.c !== filter) return false;
      const name = x.f.toLowerCase();
      return words.every((w) => name.includes(w));
    });
  }, [all, q, filter]);

  useEffect(() => setLimit(PAGE), [q, filter]);
  useEffect(() => {
    // not on phones: the keyboard would cover the list
    if (!window.matchMedia("(pointer: coarse)").matches) searchRef.current?.focus({ preventScroll: true });
  }, []);

  // load the little "name only" preview file for rows as they scroll into view
  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && loadFontPreview((e.target as HTMLElement).dataset.family!)),
      { root, rootMargin: "120px" },
    );
    root.querySelectorAll<HTMLElement>("[data-family]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [shown, limit]);

  const pick = (x: FontListItem) => onPick(x.f, x);

  return (
    <div>
          <div className="border-b border-line p-2">
            <label className="flex items-center gap-2 rounded-lg bg-paper px-2.5 py-1.5">
              <Search className="size-3.5 shrink-0 text-muted" />
              <input
                ref={searchRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && shown[0] && pick(shown[0])}
                placeholder={list ? `Search ${all.length.toLocaleString("en-IN")} fonts` : "Search fonts"}
                aria-label="Search fonts"
                className="w-full min-w-0 bg-transparent text-sm outline-none focus-visible:!outline-none"
              />
              {q && (
                <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-muted hover:text-ink"><X className="size-3.5" /></button>
              )}
            </label>
            <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FILTERS.map((f) => (
                <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)} className="px-2.5 text-[11px]">{f.label}</Chip>
              ))}
            </div>
          </div>
          <ul
            ref={listRef}
            role="listbox"
            aria-label="Fonts"
            className="max-h-72 overflow-y-auto p-1"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.scrollTop + el.clientHeight > el.scrollHeight - 200 && limit < shown.length) setLimit((l) => l + PAGE);
            }}
          >
            {!list && (
              <li className="flex items-center gap-2 px-2.5 py-2 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" /> Loading all Google Fonts…</li>
            )}
            {shown.slice(0, limit).map((x, i) => {
              const on = x.f === value;
              const firstMore = list && filter === "all" && !q && i === FONTS.length;
              return (
                <li key={x.f} data-family={x.f}>
                  {firstMore && <p className="mx-2 mb-1 mt-2 border-t border-line pt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">All Google Fonts</p>}
                  {i === 0 && filter === "all" && !q && <p className="mx-2 mb-1 mt-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Our picks</p>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => pick(x)}
                    className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-paper", on && "bg-brand-soft")}
                  >
                    <span className="min-w-0 flex-1 truncate text-[15px]" style={{ fontFamily: `"${x.f}", sans-serif` }}>{x.f}</span>
                    <span className="shrink-0 text-[10px] text-muted">
                      {x.s.includes("devanagari") ? "हिंदी" : x.s.find((s) => INDIAN.includes(s)) ?? FONT_CATEGORY_LABEL[x.c]}
                    </span>
                    {on && <Check className="size-3.5 shrink-0 text-brand" />}
                  </button>
                </li>
              );
            })}
            {list && shown.length === 0 && <li className="px-2.5 py-3 text-xs text-muted">No font matches “{q}”.</li>}
          </ul>
          <p className="border-t border-line px-3 py-1.5 text-[10px] text-muted">
            {shown.length.toLocaleString("en-IN")} fonts · all free Google Fonts (open licences, fine for business use)
          </p>
    </div>
  );
}
