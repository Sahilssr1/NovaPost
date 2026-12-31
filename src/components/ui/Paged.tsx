"use client";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { api, cn } from "@/lib/client";
import { accountText } from "@/lib/i18n-account";
import type { Locale } from "@/lib/i18n";
import { Input, Select } from "./Field";
import { useToast } from "./Toast";

/*
 * The parts every long list uses: a box that scrolls inside itself, a search field and page buttons.
 *   useServerList  the server searches and sends one page (lists that can get very long)
 *   usePaged       everything is already here; search and pages happen in the browser
 */

/** Goes on the <thead> of a table in a ScrollBox, so the headings stay in view. */
export const STICKY_HEAD = "sticky top-0 z-[1] bg-paper text-left text-xs font-bold uppercase tracking-wide text-muted shadow-[0_1px_0_var(--color-line)]";

export function ScrollBox({ label, resetKey, className = "", children }: { label: string; resetKey?: unknown; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // a new page or search starts at the top
  useEffect(() => void box.current?.scrollTo({ top: 0 }), [resetKey]);
  return (
    <div ref={box} role="region" aria-label={label} tabIndex={0} className={cn("relative max-h-[min(65vh,40rem)] overflow-auto scrollbar-thin outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand", className)}>
      {children}
    </div>
  );
}

export function SearchBox({ value, onChange, label, className = "" }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <label className={cn("relative block w-full min-w-0 sm:w-72", className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} maxLength={80} autoComplete="off" className="pl-10" />
    </label>
  );
}

/** 1 … 4 5 [6] 7 8 … 17 */
function pageList(page: number, pages: number): (number | "…")[] {
  const out: (number | "…")[] = [1];
  const from = Math.max(2, page - 1), to = Math.min(pages - 1, page + 1);
  if (from > 2) out.push("…");
  for (let n = from; n <= to; n++) out.push(n);
  if (to < pages - 1) out.push("…");
  if (pages > 1) out.push(pages);
  return out;
}

const SIZES = [10, 25, 50, 100];

/** "1–25 of 130", rows per page and the page buttons. */
export function Pager({ page, size, total, onPage, onSize, locale = "en", className = "" }: { page: number; size: number; total: number; onPage: (p: number) => void; onSize?: (n: number) => void; locale?: Locale; className?: string }) {
  const t = accountText(locale);
  if (!total) return null;
  const pages = Math.max(1, Math.ceil(total / size));
  const btn = "inline-flex h-9 min-w-9 items-center justify-center whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav aria-label={t("pg.pages")} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5", className)}>
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="whitespace-nowrap tabular-nums">{t("pg.showing", { a: (page - 1) * size + 1, b: Math.min(total, page * size), n: total.toLocaleString("en-IN") })}</span>
        {onSize && total > SIZES[0] && (
          <Select aria-label={t("pg.size")} value={String(size)} onChange={(e) => onSize(Number(e.target.value))} className="!h-9 !w-auto !text-sm">
            {SIZES.map((n) => <option key={n} value={n}>{t("pg.per", { n })}</option>)}
          </Select>
        )}
      </div>
      {pages > 1 && (
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={cn(btn, "gap-1 hover:bg-paper")} aria-label={t("pg.prev")}>
            <ChevronLeft className="size-4" /><span className="hidden sm:inline">{t("pg.prev")}</span>
          </button>
          {pageList(page, pages).map((n, i) =>
            n === "…" ? (
              <span key={`gap${i}`} className="grid h-9 w-4 place-items-center text-sm text-muted sm:w-6">…</span>
            ) : (
              <button key={n} type="button" onClick={() => onPage(n)} aria-current={n === page ? "page" : undefined} className={cn(btn, n === page ? "bg-brand text-white shadow-sm" : "text-ink hover:bg-paper")}>{n}</button>
            ),
          )}
          <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={cn(btn, "gap-1 hover:bg-paper")} aria-label={t("pg.next")}>
            <span className="hidden sm:inline">{t("pg.next")}</span><ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </nav>
  );
}

/** Search and pages over a list that is already in the browser. Every word typed must be found somewhere in `text(item)`. */
export function usePaged<T>(items: T[], text: (item: T) => string, startSize = 25) {
  const [q, setQuery] = useState("");
  const [wanted, setPage] = useState(1);
  const [size, setSizeOnly] = useState(startSize);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? items.filter((i) => { const s = text(i).toLowerCase(); return words.every((w) => s.includes(w)); }) : items;
  // deleting the last row of the last page goes back one page
  const page = Math.min(wanted, Math.max(1, Math.ceil(found.length / size)));
  const setQ = (v: string) => { setQuery(v); setPage(1); };
  const setSize = (n: number) => { setSizeOnly(n); setPage(1); };
  return { q, setQ, shown: found.slice((page - 1) * size, page * size), total: found.length, resetKey: `${q}|${page}|${size}`, pager: { page, size, total: found.length, onPage: setPage, onSize: setSize } };
}

/** Search and pages done by the server. Sent as POST: people search by email, and that must not end up in a web address. */
export function useServerList<T>(url: string, filters: Record<string, string> = {}, startSize = 25) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSizeOnly] = useState(startSize);
  const [data, setData] = useState<{ items: T[]; total: number; page: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const extra = JSON.stringify(filters);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const r = await api<{ items: T[]; total: number; page: number }>(url, { method: "POST", json: { ...JSON.parse(extra), q: query, page, size } });
      if (mine !== latest.current) return; // an older, slower answer must not replace a newer one
      setData(r);
      setFailed(false);
    } catch (e) {
      if (mine !== latest.current) return;
      setFailed(true);
      toast.error(e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, extra, query, page, size]);
  useEffect(() => void load(), [load]);

  // search as you type, after a short pause
  useEffect(() => {
    if (q.trim() === query) return;
    const timer = setTimeout(() => { setPage(1); setQuery(q.trim()); }, 300);
    return () => clearTimeout(timer);
  }, [q, query]);

  return {
    q, setQ, query, load, failed, items: data?.items ?? null, total: data?.total ?? 0,
    /** call when a filter changes */
    first: () => setPage(1),
    resetKey: `${query}|${extra}|${data?.page}|${size}`,
    pager: { page: data?.page ?? 1, size, total: data?.total ?? 0, onPage: setPage, onSize: (n: number) => { setSizeOnly(n); setPage(1); } },
  };
}

export type PagedRow = { key: string; text: string; group?: string; node: React.ReactNode };

/** A customer's own history (made on the server): search, pages and a box that scrolls. With `head` it is a table and each node a <tr>. */
export function PagedRows({ rows, head, label, locale, minWidth = 560, className = "" }: { rows: PagedRow[]; head?: React.ReactNode; label: string; locale: Locale; minWidth?: number; className?: string }) {
  const t = accountText(locale);
  const list = usePaged(rows, useMemo(() => (r: PagedRow) => r.text, []));
  const none = <p className="px-5 py-10 text-center text-sm text-muted">{t("pg.none")}</p>;
  return (
    <div className={cn("overflow-hidden rounded-3xl border border-line bg-white", className)}>
      {rows.length > 5 && <div className="border-b border-line p-3 sm:px-5"><SearchBox value={list.q} onChange={list.setQ} label={t("pg.search")} /></div>}
      <ScrollBox label={label} resetKey={list.resetKey}>
        {list.total === 0 ? none : head ? (
          <table className="w-full text-left text-sm" style={{ minWidth }}>
            <thead className={STICKY_HEAD}>{head}</thead>
            <tbody className="divide-y divide-line">{list.shown.map((r) => <Fragment key={r.key}>{r.node}</Fragment>)}</tbody>
          </table>
        ) : (
          <ul className="divide-y divide-line">
            {list.shown.map((r, i) => (
              <Fragment key={r.key}>
                {r.group && r.group !== list.shown[i - 1]?.group && <li className="sticky top-0 z-[1] bg-paper px-5 py-2 text-xs font-bold uppercase tracking-wide text-muted">{r.group}</li>}
                {r.node}
              </Fragment>
            ))}
          </ul>
        )}
      </ScrollBox>
      {rows.length > 10 && <Pager {...list.pager} locale={locale} className="border-t border-line p-3 sm:px-5" />}
    </div>
  );
}
