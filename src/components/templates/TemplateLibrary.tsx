"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, List, Search, SlidersHorizontal, X, Heart } from "lucide-react";
import { TemplateCard, TemplateGrid, tileRatio, type CardTemplate } from "./TemplateCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { api, cn } from "@/lib/client";
import { TIERS, TIER_INFO, isTier } from "@/lib/tiers";

type Opt = { value: string; label: string };
export type Facets = { categories: Opt[]; industries: Opt[]; festivals: Opt[]; languages: Opt[]; formats: Opt[] };
type Result = { total: number; page: number; pages: number; items: CardTemplate[] };

const FILTER_KEYS = ["q", "category", "industry", "festival", "lang", "format", "kind", "price", "tier", "sort", "favorites"] as const;
const SUGGESTIONS = ["Good morning", "Restaurant", "Real estate", "Admission open", "Birthday", "Sale", "Gym"];

const TEXT = {
  en: {
    category: "Category", festival: "Festival / day", industry: "Industry", format: "Size & format", lang: "Language", type: "Type", tier: "Tier", all: "All", image: "Image", video: "Video", allTiers: "All tiers", paid: "All paid tiers",
    favs: "Only my favourites", fav: "Favourites", placeholder: "Search by festival, business, occasion or language…", search: "Search", searching: "Searching…", templates: "templates", forQ: (q: string) => ` for “${q}”`,
    filters: "Filters", trending: "Trending", newest: "Newest", popular: "Most used", clear: "Clear all", errorTitle: "Couldn't load templates", retry: "Try again", noneTitle: "No templates match",
    noneBody: "Try a different word, or remove a filter. You can also start from a blank canvas.", clearFilters: "Clear filters", blank: "Blank design", end: (n: number) => `That's all ${n} templates`, show: (n: number) => `Show ${n} templates`,
  },
  hi: {
    category: "कैटेगरी", festival: "त्योहार / दिवस", industry: "बिज़नेस", format: "साइज़ और फ़ॉर्मेट", lang: "भाषा", type: "टाइप", tier: "टियर", all: "सभी", image: "फ़ोटो", video: "वीडियो", allTiers: "सभी टियर", paid: "सभी पेड टियर",
    favs: "सिर्फ़ मेरे पसंदीदा", fav: "पसंदीदा", placeholder: "त्योहार, बिज़नेस, मौका या भाषा से खोजें…", search: "खोजें", searching: "खोज रहे हैं…", templates: "टेम्पलेट", forQ: (q: string) => ` “${q}” के लिए`,
    filters: "फ़िल्टर", trending: "ट्रेंडिंग", newest: "सबसे नए", popular: "सबसे ज़्यादा इस्तेमाल", clear: "सभी हटाएँ", errorTitle: "टेम्पलेट लोड नहीं हो सके", retry: "फिर कोशिश करें", noneTitle: "कोई टेम्पलेट नहीं मिला",
    noneBody: "कोई दूसरा शब्द लिखें या एक फ़िल्टर हटाएँ। आप खाली कैनवास से भी शुरू कर सकते हैं।", clearFilters: "फ़िल्टर हटाएँ", blank: "खाली डिज़ाइन", end: (n: number) => `बस, इतने ही ${n} टेम्पलेट हैं`, show: (n: number) => `${n} टेम्पलेट देखें`,
  },
};

/** `initial` = the first results, already in the page when it arrives (faster, and search engines can read them). */
export function TemplateLibrary({ initial, facets, loggedIn, labels, locale }: { initial: Result | null; facets: Facets; loggedIn: boolean; locale: "en" | "hi"; labels: { use: string; free: string; premium: string } }) {
  const L = TEXT[locale];
  const tierName = (x: (typeof TIERS)[number]) => (locale === "hi" ? TIER_INFO[x].labelHi : TIER_INFO[x].label);
  // the next festivals come first, so the ideas always fit the season
  const ideas = [...facets.festivals.slice(0, 4).map((f) => f.label.split(" · ")[0]), ...SUGGESTIONS];
  const latest = useRef(0);
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const params = useMemo(() => Object.fromEntries(FILTER_KEYS.map((k) => [k, sp.get(k) ?? ""])) as Record<(typeof FILTER_KEYS)[number], string>, [sp]);
  const [items, setItems] = useState<CardTemplate[]>(initial?.items ?? []);
  const [total, setTotal] = useState(initial?.total ?? 0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(initial?.pages ?? 1);
  const [loading, setLoading] = useState(!initial);
  /** the filters the results on screen belong to; the ones that came with the page need no second request */
  const shown = useRef(initial ? params : null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [q, setQ] = useState(params.q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(sp.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [sp, router, pathname],
  );
  // the tier picker replaces the older free/premium "price" filter
  const setTiers = useCallback(
    (value: string) => {
      const next = new URLSearchParams(sp.toString());
      next.delete("price");
      if (value) next.set("tier", value);
      else next.delete("tier");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [sp, router, pathname],
  );

  const load = useCallback(
    async (p: number, append: boolean) => {
      const mine = ++latest.current; // an older, slower answer must not replace this one
      setLoading(true);
      setError(null);
      if (!append) setItems([]); // no old results while the new ones load
      const qs = new URLSearchParams();
      for (const k of FILTER_KEYS) if (params[k]) qs.set(k, params[k]);
      qs.set("page", String(p));
      qs.set("pageSize", "24"); // full rows with 2, 3 and 4 columns
      try {
        const r = await api<Result>(`/api/templates?${qs}`);
        if (mine !== latest.current) return;
        setItems((prev) => (append ? [...prev, ...r.items] : r.items));
        setTotal(r.total);
        setPages(r.pages);
        setPage(p);
      } catch (e) {
        if (mine === latest.current) setError((e as Error).message);
      } finally {
        if (mine === latest.current) setLoading(false);
      }
    },
    [params],
  );

  useEffect(() => {
    setQ(params.q);
    if (shown.current === params) return;
    shown.current = params;
    load(1, false);
  }, [load, params.q]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !loading && page < pages) load(page + 1, true);
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loading, page, pages, load]);

  const active = FILTER_KEYS.filter((k) => k !== "sort" && k !== "q" && params[k]);
  const labelFor = (k: string, v: string) => {
    const map: Record<string, Opt[]> = { category: facets.categories, industry: facets.industries, festival: facets.festivals, lang: facets.languages, format: facets.formats };
    if (k === "price") return v === "free" ? tierName("ESSENTIALS") : L.paid;
    if (k === "tier") return isTier(v) ? tierName(v) : v;
    if (k === "kind") return v === "VIDEO" ? L.video : L.image;
    if (k === "favorites") return L.fav;
    return map[k]?.find((o) => o.value === v)?.label ?? v;
  };

  const Filters = (
    <div className="space-y-5">
      <FilterSelect all={L.all} label={L.category} value={params.category} options={facets.categories} onChange={(v) => setParam("category", v)} />
      <FilterSelect all={L.all} label={L.festival} value={params.festival} options={facets.festivals} onChange={(v) => setParam("festival", v)} />
      <FilterSelect all={L.all} label={L.industry} value={params.industry} options={facets.industries} onChange={(v) => setParam("industry", v)} />
      <FilterSelect all={L.all} label={L.format} value={params.format} options={facets.formats} onChange={(v) => setParam("format", v)} />
      <FilterSelect all={L.all} label={L.lang} value={params.lang} options={facets.languages} onChange={(v) => setParam("lang", v)} />
      <Segmented label={L.type} value={params.kind} onChange={(v) => setParam("kind", v)} options={[{ value: "", label: L.all }, { value: "STATIC", label: L.image }, { value: "VIDEO", label: L.video }]} />
      <div>
        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">{L.tier}</span>
        <div className="grid grid-cols-2 gap-1.5">
          {[{ value: "", label: L.allTiers, dot: "bg-line" }, ...TIERS.map((x) => ({ value: x, label: tierName(x), dot: TIER_INFO[x].dot }))].map((o) => {
            const on = (params.tier || "") === o.value && (o.value !== "" || !params.price);
            return (
              <button
                key={o.value || "all"}
                onClick={() => setTiers(o.value)}
                aria-pressed={on}
                className={cn("flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm font-semibold transition", on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink/80 hover:border-ink/30")}
              >
                <span className={cn("size-2.5 shrink-0 rounded-full", o.dot, on && "ring-2 ring-white/80", on && o.value === "" && "bg-white")} />
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
      {loggedIn && (
        <button onClick={() => setParam("favorites", params.favorites ? "" : "1")} className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold", params.favorites ? "border-coral bg-coral-soft text-[#C2392F]" : "border-line bg-white")}>
          <Heart className={cn("size-4", params.favorites && "fill-current")} /> {L.favs}
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto grid max-w-[1320px] gap-8 px-4 sm:px-6 lg:grid-cols-[250px_minmax(0,1fr)] [&>*]:min-w-0">
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-8 pr-1 scrollbar-thin">{Filters}</div>
      </aside>

      <section aria-label="Templates">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setParam("q", q.trim());
          }}
          className="relative"
        >
          <Search className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L.placeholder} aria-label="Search templates" className="h-14 w-full rounded-2xl border border-line bg-white pl-13 pr-28 text-base shadow-card outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" />
          <button className="absolute right-2 top-2 h-10 rounded-xl bg-brand px-5 font-semibold text-white hover:bg-brand-deep">{L.search}</button>
        </form>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {ideas.map((s) => (
            <button key={s} onClick={() => setParam("q", s)} className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink/80 hover:border-brand hover:text-brand">
              {s}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-muted max-sm:order-1 max-sm:basis-[calc(100%-6rem)]" aria-live="polite">
            {loading && !items.length ? L.searching : <><strong className="text-ink">{total.toLocaleString("en-IN")}</strong> {L.templates}{params.q && L.forQ(params.q)}</>}
          </p>
          <button onClick={() => setFiltersOpen(true)} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold max-sm:order-3 max-sm:flex-1 lg:hidden">
            <SlidersHorizontal className="size-4" /> {L.filters} {active.length > 0 && <span className="rounded-full bg-brand px-1.5 text-xs text-white">{active.length}</span>}
          </button>
          <select value={params.sort || "trending"} onChange={(e) => setParam("sort", e.target.value === "trending" ? "" : e.target.value)} className="h-10 rounded-full border border-line bg-white px-4 text-sm font-semibold max-sm:order-3 max-sm:min-w-0 max-sm:flex-1" aria-label="Sort">
            <option value="trending">{L.trending}</option>
            <option value="newest">{L.newest}</option>
            <option value="popular">{L.popular}</option>
          </select>
          {/* on phones: the count and this switch in the first row, Filters and the order in the second */}
          <div className="flex rounded-full border border-line bg-white p-1 max-sm:order-2" role="group" aria-label="View">
            <button onClick={() => setView("grid")} aria-pressed={view === "grid"} className={cn("rounded-full p-1.5", view === "grid" && "bg-ink text-white")} aria-label="Grid view"><LayoutGrid className="size-4" /></button>
            <button onClick={() => setView("list")} aria-pressed={view === "list"} className={cn("rounded-full p-1.5", view === "list" && "bg-ink text-white")} aria-label="List view"><List className="size-4" /></button>
          </div>
        </div>

        {active.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {active.map((k) => (
              <button key={k} onClick={() => setParam(k, "")} className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">
                {labelFor(k, params[k])} <X className="size-3.5" />
              </button>
            ))}
            <button onClick={() => router.replace(pathname, { scroll: false })} className="text-sm font-semibold text-muted underline">{L.clear}</button>
          </div>
        )}

        <div className="mt-6">
          {error ? (
            <EmptyState title={L.errorTitle} body={error}>
              <button onClick={() => load(1, false)} className="rounded-full bg-brand px-5 py-2 font-semibold text-white">{L.retry}</button>
            </EmptyState>
          ) : !loading && items.length === 0 ? (
            <EmptyState title={L.noneTitle} body={L.noneBody}>
              <button onClick={() => router.replace(pathname)} className="rounded-full bg-brand px-5 py-2 font-semibold text-white">{L.clearFilters}</button>
              <a href="/create" className="rounded-full border border-line bg-white px-5 py-2 font-semibold">{L.blank}</a>
            </EmptyState>
          ) : view === "grid" ? (
            <TemplateGrid items={items} labels={labels} className="grid-cols-2 sm:grid-cols-3 xl:grid-cols-4">
              {loading && Array.from({ length: 12 }).map((_, i) => <div key={i} className="skeleton rounded-[var(--radius-card)]" style={{ aspectRatio: tileRatio(items) }} />)}
            </TemplateGrid>
          ) : (
            <div className="grid gap-3">
              {items.map((t) => <TemplateCard key={t.id} t={t} layout="list" labels={labels} />)}
              {loading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}
            </div>
          )}
          <div ref={sentinel} className="h-4" />
          {!loading && page >= pages && items.length > 0 && <p className="py-8 text-center text-sm text-muted">{L.end(total)}</p>}
        </div>
      </section>

      {filtersOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-night/50" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[min(360px,90vw)] overflow-y-auto bg-paper p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">{L.filters}</h2>
              <button onClick={() => setFiltersOpen(false)} className="rounded-full p-2 hover:bg-ink/5" aria-label="Close"><X className="size-5" /></button>
            </div>
            {Filters}
            <button onClick={() => setFiltersOpen(false)} className="mt-6 h-12 w-full rounded-full bg-brand font-semibold text-white">{L.show(total)}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterSelect({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: Opt[]; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-medium">
        <option value="">{all}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function Segmented({ label, value, options, onChange }: { label: string; value: string; options: Opt[]; onChange: (v: string) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">{label}</span>
      <div className="flex rounded-xl border border-line bg-white p-1">
        {options.map((o) => (
          <button key={o.value} onClick={() => onChange(o.value)} aria-pressed={value === o.value} className={cn("flex-1 rounded-lg py-1.5 text-sm font-semibold transition", value === o.value ? "bg-ink text-white" : "text-muted hover:text-ink")}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
