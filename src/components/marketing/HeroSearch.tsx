"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Search, ArrowRight, TrendingUp, CalendarHeart, LayoutTemplate, Loader2, Crown } from "lucide-react";
import { FORMATS } from "@/lib/design/formats";
import { thumbSrc } from "@/lib/thumbs";
import { formatIndia } from "@/lib/india-time";

const SUGGEST = [
  "Good morning Hindi", "Restaurant menu offer", "Real estate new launch", "Admission open", "Birthday invitation", "Grand opening", "Diwali offer post", "Diwali wishes", "Eid Mubarak",
  "Republic Day", "Holi wishes", "Gym membership", "Salon bridal package", "Jewellery wedding collection", "Wedding invitation",
  "We are hiring", "YouTube thumbnail", "Visiting card", "Christmas", "New Year", "Makar Sankranti", "Flash sale",
];

type Tpl = { id: string; title: string; width: number; height: number; thumbnailUrl: string | null; updatedAt: string; tier?: string; festival?: { name: string } | null; category?: { name: string } | null };
type Fest = { slug: string; name: string; nameHi: string | null; date: string };
/** One row of the dropdown; `href` is where Enter / click goes. */
type Row = { key: string; href: string };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const hit = (text: string, q: string) => q.split(" ").every((w) => norm(text).includes(w));

export function HeroSearch({ placeholder, popularLabel, searchLabel, variant = "dark" }: { placeholder: string; popularLabel: string; searchLabel: string; variant?: "dark" | "light" }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [idx, setIdx] = useState(-1);
  const [tpl, setTpl] = useState<{ q: string; items: Tpl[]; total: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [fests, setFests] = useState<Fest[] | null>(null);
  const [box, setBox] = useState<{ left: number; top: number; width: number; maxH: number } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const term = norm(q);

  // festivals: fetched once, the first time the box is used
  useEffect(() => {
    if (!focus || fests) return;
    fetch("/api/festivals?limit=60").then((r) => (r.ok ? r.json() : { festivals: [] })).then((d) => setFests(d.festivals ?? [])).catch(() => setFests([]));
  }, [focus, fests]);

  // templates: live results while typing (debounced; stale answers are ignored)
  useEffect(() => {
    if (term.length < 2) {
      setTpl(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/templates?q=${encodeURIComponent(term)}&pageSize=6`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setTpl({ q: term, items: d.items ?? [], total: d.total ?? 0 });
          setLoading(false);
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setLoading(false); // offline etc.: drop "Searching…", Search still works
        });
    }, 180);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [term]);

  const formats = useMemo(() => (term ? FORMATS.filter((f) => hit(`${f.name} ${f.nameHi}`, term)).slice(0, 4) : []), [term]);
  const festivals = useMemo(() => {
    if (!term || !fests) return [];
    const seen = new Set<string>(); // the calendar can hold the same festival twice (e.g. two "Christmas" rows)
    return fests
      .filter((f) => hit(`${f.name} ${f.nameHi ?? ""}`, term))
      .filter((f) => {
        const k = `${norm(f.name)}|${f.date.slice(0, 10)}`;
        return !seen.has(k) && !!seen.add(k);
      })
      .slice(0, 3);
  }, [term, fests]);
  const ideas = useMemo(() => (term ? SUGGEST.filter((s) => hit(s, term)).slice(0, 3) : [...new Set([...(fests ?? []).map((f) => f.name)])].slice(0, 2).concat(SUGGEST.slice(0, 4))), [term, fests]);
  const templates = tpl && tpl.q === term ? tpl.items : [];
  const total = tpl && tpl.q === term ? tpl.total : 0;
  const allHref = `/templates?q=${encodeURIComponent(q.trim())}`;

  // flat list in display order, for arrow keys
  const rows: Row[] = useMemo(
    () => [
      ...ideas.map((s) => ({ key: `i:${s}`, href: `/templates?q=${encodeURIComponent(s)}` })),
      ...templates.map((t) => ({ key: `t:${t.id}`, href: `/create?template=${t.id}` })),
      ...festivals.map((f) => ({ key: `f:${f.slug}`, href: `/templates?festival=${f.slug}` })),
      ...formats.map((f) => ({ key: `s:${f.key}`, href: `/create?format=${f.key}` })),
      ...(term ? [{ key: "all", href: allHref }] : []),
    ],
    [ideas, templates, festivals, formats, term, allHref],
  );
  useEffect(() => setIdx(-1), [rows.length, term]);
  const at = (key: string) => rows.findIndex((r) => r.key === key);
  const go = (href: string) => {
    setFocus(false);
    router.push(href);
  };

  // the banner around the box clips overflow, so the list floats above the page, under the box
  const open = focus && (rows.length > 0 || loading);
  useLayoutEffect(() => {
    if (!open) return;
    let raf = 0;
    const place = () => {
      const r = formRef.current?.getBoundingClientRect();
      if (!r) return;
      const top = r.bottom + 8;
      setBox({ left: r.left, top, width: r.width, maxH: Math.max(220, window.innerHeight - top - 16) });
    };
    const onMove = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    };
    place();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const rowCls = (key: string) => `flex w-full items-center gap-3 px-4 py-2 text-left text-[15px] transition hover:bg-paper sm:px-5 ${rows[idx]?.key === key ? "bg-paper" : ""}`;
  const Head = ({ children }: { children: React.ReactNode }) => <li className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-muted first:pt-1 sm:px-5">{children}</li>;
  const empty = term.length >= 2 && !loading && !templates.length && !formats.length && !festivals.length && !ideas.length;

  const list = open && box && (
    <ul
      id="hero-search-list"
      role="listbox"
      style={{ left: box.left, top: box.top, width: box.width, maxHeight: box.maxH }}
      className="fixed z-[60] overflow-y-auto overscroll-contain rounded-2xl bg-white py-2 text-ink shadow-2xl ring-1 ring-line"
      onMouseDown={(e) => e.preventDefault() /* keep focus in the box while clicking */}
    >
      {ideas.length > 0 && <Head>{term ? "Suggestions" : popularLabel}</Head>}
      {ideas.map((s) => (
        <li key={s} role="option" aria-selected={rows[idx]?.key === `i:${s}`}>
          <button type="button" onClick={() => go(rows[at(`i:${s}`)].href)} className={rowCls(`i:${s}`)}>
            <TrendingUp className="size-4 shrink-0 text-coral" /> <span className="truncate">{s}</span>
          </button>
        </li>
      ))}

      {term.length >= 2 && (templates.length > 0 || loading) && <Head>Templates{total ? ` · ${total.toLocaleString("en-IN")}` : ""}</Head>}
      {loading && !templates.length && (
        <li className="flex items-center gap-2 px-4 py-2 text-sm text-muted sm:px-5"><Loader2 className="size-4 animate-spin" /> Searching…</li>
      )}
      {templates.map((t) => {
        const sub = t.festival?.name ?? t.category?.name ?? `${t.width} × ${t.height}`;
        return (
          <li key={t.id} role="option" aria-selected={rows[idx]?.key === `t:${t.id}`}>
            <button type="button" onClick={() => go(`/create?template=${t.id}`)} className={rowCls(`t:${t.id}`)}>
              <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumbSrc(t)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{t.title}</span>
                <span className="block truncate text-xs text-muted">{sub}</span>
              </span>
              {t.tier && t.tier !== "ESSENTIALS" && <Crown className="size-4 shrink-0 text-[#B7791F]" aria-label="Paid tier" />}
            </button>
          </li>
        );
      })}

      {festivals.length > 0 && <Head>Festivals</Head>}
      {festivals.map((f) => (
        <li key={f.slug} role="option" aria-selected={rows[idx]?.key === `f:${f.slug}`}>
          <button type="button" onClick={() => go(`/templates?festival=${f.slug}`)} className={rowCls(`f:${f.slug}`)}>
            <CalendarHeart className="size-4 shrink-0 text-coral" />
            <span className="min-w-0 flex-1 truncate">{f.name}</span>
            <span className="shrink-0 text-xs text-muted">{formatIndia(f.date, { day: "numeric", month: "short" })}</span>
          </button>
        </li>
      ))}

      {formats.length > 0 && <Head>Sizes</Head>}
      {formats.map((f) => (
        <li key={f.key} role="option" aria-selected={rows[idx]?.key === `s:${f.key}`}>
          <button type="button" onClick={() => go(`/create?format=${f.key}`)} className={rowCls(`s:${f.key}`)}>
            <LayoutTemplate className="size-4 shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate">{f.name}</span>
            <span className="shrink-0 text-xs text-muted">{f.width} × {f.height}</span>
          </button>
        </li>
      ))}

      {empty && <li className="px-4 py-3 text-sm text-muted sm:px-5">No exact match. Press Search to look through every template.</li>}

      {term && (
        <li role="option" aria-selected={rows[idx]?.key === "all"} className="mt-1 border-t border-line pt-1">
          <button type="button" onClick={() => go(allHref)} className={`${rowCls("all")} font-semibold text-brand`}>
            <Search className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">See all results for “{q.trim()}”</span>
            <ArrowRight className="size-4 shrink-0" />
          </button>
        </li>
      )}
    </ul>
  );

  return (
    <div className={`relative ${variant === "light" ? "mx-auto max-w-3xl" : "max-w-xl"}`}>
      <form
        ref={formRef}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (idx >= 0 && rows[idx]) return go(rows[idx].href);
          if (q.trim()) go(allHref);
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute left-4 sm:left-5 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setFocus(true);
          }}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIdx((i) => Math.min(rows.length - 1, i + 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setIdx((i) => Math.max(-1, i - 1));
            }
            if (e.key === "Escape") setFocus(false);
          }}
          placeholder={placeholder}
          aria-label="Search templates"
          role="combobox"
          aria-autocomplete="list"
          aria-controls="hero-search-list"
          aria-expanded={open}
          enterKeyHint="search"
          autoComplete="off"
          className={`h-[clamp(3rem,7svh,4rem)] w-full rounded-2xl border-0 bg-white pl-12 pr-[7.5rem] text-[15px] sm:pl-14 sm:pr-36 sm:text-base text-ink ${variant === "light" ? "shadow-[0_18px_40px_-24px_rgba(121,85,233,0.55)] ring-2 ring-brand/25 focus:ring-brand/60" : "shadow-[0_20px_50px_-20px_rgba(0,0,0,0.5)] ring-4 ring-white/20 focus:ring-sun/60"} outline-none placeholder:text-muted/80`}
        />
        <button className="absolute right-2 top-1/2 inline-flex h-[calc(100%-1rem)] -translate-y-1/2 items-center gap-1.5 rounded-xl bg-coral px-3.5 sm:px-5 font-bold text-white transition hover:brightness-95">
          {searchLabel} <ArrowRight className="size-4" />
        </button>
      </form>
      {list && createPortal(list, document.body)}
    </div>
  );
}
