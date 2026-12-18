"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/client";

export type SearchOption = { value: string; label: string; hint?: string };

/**
 * A dropdown with a search box. Type to filter, arrow keys to move, Enter to pick, Esc to close.
 * `emptyLabel` adds a "none" choice with the value "".
 */
export function SearchSelect({
  id,
  value,
  onChange,
  options,
  emptyLabel,
  placeholder = "Choose…",
  searchPlaceholder = "Type to search…",
  disabled,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchOption[];
  emptyLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();

  const all = useMemo(() => (emptyLabel != null ? [{ value: "", label: emptyLabel }, ...options] : options), [options, emptyLabel]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return all;
    return all.filter((o) => o.value !== "" && (o.label.toLowerCase().includes(s) || o.hint?.toLowerCase().includes(s)));
  }, [all, q]);
  const current = all.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // open upward when there isn't room below (e.g. at the bottom of a pop-up window)
    const r = box.current?.getBoundingClientRect();
    let bottom = window.innerHeight;
    for (let el = box.current?.parentElement; el; el = el.parentElement) {
      const o = getComputedStyle(el).overflowY;
      if (o === "auto" || o === "scroll" || o === "hidden") { bottom = Math.min(bottom, el.getBoundingClientRect().bottom); break; }
    }
    setUp(!!r && bottom - r.bottom < 330 && r.top > bottom - r.bottom);
    setQ("");
    setActive(Math.max(0, all.findIndex((o) => o.value === value)));
    requestAnimationFrame(() => search.current?.focus());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(shown.length - 1, a + 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
    else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) choose(shown[active].value);
    } else if (e.key === "Escape") (e.preventDefault(), setOpen(false));
  };

  return (
    <div ref={box} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") && !open && (e.preventDefault(), setOpen(true))}
        className={cn(
          "flex h-11 w-full items-center gap-2 rounded-xl border bg-white px-3.5 text-left text-[15px] transition focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-paper",
          open ? "border-brand ring-4 ring-brand/10" : "border-line focus:border-brand",
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", current && current.value !== "" ? "text-ink" : "text-muted")}>
          {current ? current.label : placeholder}
        </span>
        {current?.hint && <span className="shrink-0 text-xs text-muted">{current.hint}</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition", open && "rotate-180")} />
      </button>

      {open && (
        <div className={cn("absolute inset-x-0 z-40 overflow-hidden rounded-xl border border-line bg-white shadow-xl", up ? "bottom-full mb-1.5" : "top-full mt-1.5")}>
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search className="size-4 shrink-0 text-muted" />
            <input
              ref={search}
              value={q}
              onChange={(e) => (setQ(e.target.value), setActive(0))}
              onKeyDown={onKey}
              placeholder={searchPlaceholder}
              aria-controls={listId}
              aria-label="Search"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted/70 focus:outline-none focus-visible:outline-none"
            />
            {q && (
              <button type="button" onClick={() => (setQ(""), search.current?.focus())} aria-label="Clear search" className="rounded-md p-1 text-muted hover:bg-paper">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <ul ref={list} id={listId} role="listbox" className="max-h-64 overflow-auto py-1">
            {shown.length === 0 && <li className="px-3.5 py-3 text-sm text-muted">Nothing matches “{q}”</li>}
            {shown.map((o, i) => (
              <li
                key={o.value || "__none"}
                data-i={i}
                role="option"
                aria-selected={o.value === value}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => (e.preventDefault(), choose(o.value))}
                className={cn("flex cursor-pointer items-center gap-2 px-3.5 py-2 text-sm", i === active && "bg-brand-soft", o.value === "" && "text-muted")}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span className="shrink-0 text-xs text-muted">{o.hint}</span>}
                {o.value === value ? <Check className="size-4 shrink-0 text-brand" /> : <span className="size-4 shrink-0" />}
              </li>
            ))}
          </ul>
          {all.length > 8 && <p className="border-t border-line px-3.5 py-1.5 text-[11px] text-muted">{shown.filter((o) => o.value !== "").length} of {options.length}</p>}
        </div>
      )}
    </div>
  );
}
