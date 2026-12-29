"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Pipette, Search, X } from "lucide-react";
import type { Fill } from "@/lib/design/types";
import { cn } from "@/lib/client";
import { fillToCss } from "./render-utils";
import { useEditor } from "./store";

export const SWATCHES = ["#7955E9", "#FF6B4A", "#FFD447", "#B9EBD5", "#FAF9F6", "#101828", "#FFFFFF", "#E63946", "#F77F00", "#2A9D8F", "#0077B6", "#7B2CBF", "#FF8FAB", "#6A994E", "#8D6E63"];

/* ---------- full colour palette: 12 hues + grey, 8 shades each (generated, so every colour is free to use) ---------- */
const hsl = (h: number, s: number, l: number) => {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0");
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
};
const HUES: [string, number, number][] = [
  ["Red", 0, 80], ["Orange", 24, 92], ["Amber", 40, 95], ["Yellow", 52, 95], ["Lime", 84, 70], ["Green", 140, 60],
  ["Teal", 172, 70], ["Sky", 198, 85], ["Blue", 220, 80], ["Indigo", 245, 70], ["Purple", 270, 70], ["Pink", 330, 80],
];
const LIGHTS = [95, 87, 76, 64, 52, 42, 32, 22];
/** rows = shades (light → dark), columns = grey + hues */
export const PALETTE_ROWS: { name: string; hex: string }[][] = LIGHTS.map((l, r) => [
  { name: `Grey ${r + 1}`, hex: hsl(220, 10, [97, 90, 80, 66, 50, 36, 24, 12][r]) },
  ...HUES.map(([name, h, sat]) => ({ name: `${name} ${r + 1}`, hex: hsl(h, sat, h >= 40 && h <= 90 ? Math.min(98, l + 4) : l) })),
]);
const RECENT_KEY = "kx-recent-colors";
const readRecent = (): string[] => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[]; } catch { return []; }
};
const pushRecent = (c: string) => {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([c, ...readRecent().filter((x) => x.toLowerCase() !== c.toLowerCase())].slice(0, 13))); } catch { /* private mode */ }
};

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-3.5 last:border-0">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</h3>
        {right}
      </div>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span className="shrink-0 text-ink/70">{label}</span>
      <div className="flex min-w-0 items-center justify-end gap-1.5">{children}</div>
    </label>
  );
}

/* ---------- shared bits of the side panels ---------- */

/** Small heading above a block in the left panel. */
export function PanelHeading({ children, right, className }: { children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-2", className)}>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{children}</h3>
      {right}
    </div>
  );
}

/** Filter button: every row of choices in the editor uses this one look. */
export function Chip({ active, children, className, ...rest }: { active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={!!active} {...rest} className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition", active ? "bg-brand text-white" : "bg-ink/5 text-ink/70 hover:bg-ink/10 hover:text-ink", className)}>
      {children}
    </button>
  );
}

export function SearchBox({ value, onChange, placeholder, onSubmit, onClear, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; onSubmit?: () => void; onClear?: () => void; autoFocus?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const clear = () => {
    onChange("");
    onClear?.();
    input.current?.focus();
  };
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
        // on a phone the keyboard goes away, so the results are visible
        if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
      }}
      className="relative"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={input}
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !value) return;
          e.stopPropagation();
          clear();
        }}
        placeholder={placeholder}
        className="w-full rounded-xl border border-line bg-paper py-2.5 pl-9 pr-9 text-sm outline-none focus:border-brand focus:bg-white"
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={clear} className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink">
          <X className="size-3.5" />
        </button>
      )}
    </form>
  );
}

/** One row that scrolls sideways: no scrollbar, soft edges and small arrows when there is more. */
export function SideScroller({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 });
    // a normal mouse wheel scrolls the row sideways, until its end
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      const atEnd = e.deltaY > 0 ? el.scrollLeft + el.clientWidth > el.scrollWidth - 2 : el.scrollLeft < 2;
      if (atEnd) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    el.addEventListener("wheel", wheel, { passive: false });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const mo = new MutationObserver(update); // items that arrive later
    mo.observe(el, { childList: true });
    return () => {
      el.removeEventListener("scroll", update);
      el.removeEventListener("wheel", wheel);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
  const go = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * Math.max(140, ref.current.clientWidth * 0.7), behavior: "smooth" });
  const arrow = "absolute top-1/2 z-[1] grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white text-ink/70 shadow ring-1 ring-line hover:text-ink";
  return (
    <div className="relative">
      <div ref={ref} role="group" aria-label={label} className={cn("flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
        {children}
      </div>
      {!edge.start && (
        <>
          <span className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-white to-transparent dark:from-[var(--surface)]" />
          <button type="button" onClick={() => go(-1)} aria-label="Scroll left" className={cn(arrow, "left-0")}><ChevronLeft className="size-4" /></button>
        </>
      )}
      {!edge.end && (
        <>
          <span className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent dark:from-[var(--surface)]" />
          <button type="button" onClick={() => go(1)} aria-label="Scroll right" className={cn(arrow, "right-0")}><ChevronRight className="size-4" /></button>
        </>
      )}
    </div>
  );
}

/** On/off switch with its label. */
export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 text-left text-sm">
      <span className="text-ink/75">{label}</span>
      <Knob on={checked} />
    </button>
  );
}
const Knob = ({ on }: { on: boolean }) => (
  <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-ink/15"}`}>
    <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
  </span>
);
/** The same switch without words, for a section's title row. */
export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)}><Knob on={checked} /></button>;
}

/** A small group of icon buttons on one grey strip. */
export function Seg({ children }: { children: React.ReactNode }) {
  return <div className="inline-flex shrink-0 gap-0.5 rounded-lg bg-ink/5 p-0.5 [&_[aria-pressed=true]]:bg-white [&_[aria-pressed=true]]:shadow-sm dark:[&_[aria-pressed=true]]:bg-white/10">{children}</div>;
}

/* ---------- popups ---------- */

/**
 * Places a popup next to its button, always fully on the screen: below it, or above when there is no room.
 * The button may move while the popup is open (the toolbar follows its element); the popup stays where it opened.
 */
export function usePopup(open: boolean, close: () => void, align: "end" | "center" = "end") {
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useLayoutEffect(() => {
    if (!open) return setPos(null);
    let b = btn.current?.getBoundingClientRect();
    const place = () => {
      const p = pop.current;
      if (!b || !p) return;
      const w = p.offsetWidth, h = p.offsetHeight, m = 8;
      const left = Math.min(Math.max(m, align === "center" ? b.left + b.width / 2 - w / 2 : b.right - w), window.innerWidth - w - m);
      const below = b.bottom + 8;
      const top = below + h <= window.innerHeight - m ? below : b.top - h - 8 >= m ? b.top - h - 8 : Math.max(m, window.innerHeight - h - m);
      setPos((cur) => (cur && cur.left === left && cur.top === top ? cur : { left, top }));
    };
    const moved = (e: Event) => {
      if (e.target instanceof Node && pop.current?.contains(e.target)) return; // scrolling inside the popup
      b = btn.current?.getBoundingClientRect() ?? b;
      place();
    };
    place();
    const ro = new ResizeObserver(place); // its content may arrive later
    if (pop.current) ro.observe(pop.current);
    window.addEventListener("resize", moved);
    window.addEventListener("scroll", moved, true);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", moved);
      window.removeEventListener("scroll", moved, true);
    };
  }, [open, align]);
  // Esc closes the popup only (it must not also deselect the element behind it)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      closeRef.current();
      btn.current?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);
  return { btn, pop, style: (pos ?? { left: 0, top: 0, visibility: "hidden" }) as React.CSSProperties };
}

/** Pressing a button must not take the cursor out of the text being edited. */
export const keepFocus = (e: React.MouseEvent) => {
  if (!(e.target as HTMLElement).closest("input, textarea, select")) e.preventDefault();
};

/** A button that opens a small window with more choices. */
export function Popover({ label, trigger, children, className, panelClass = "w-64 p-3", active, disabled, bare }: { label: string; trigger: React.ReactNode; children: React.ReactNode | ((close: () => void) => React.ReactNode); className?: string; panelClass?: string; active?: boolean; disabled?: boolean; /** without the look of an icon button */ bare?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { btn, pop, style } = usePopup(open, close, "center");
  return (
    <>
      <button ref={btn} type="button" title={label} aria-label={label} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)} className={cn(!bare && "grid size-8 shrink-0 place-items-center rounded-lg text-ink/80 transition hover:bg-ink/5 disabled:opacity-35", !bare && (open || active) && "bg-brand/10 text-brand!", className)}>
        {trigger}
      </button>
      {open && createPortal(
        <div onMouseDown={keepFocus} onContextMenu={(e) => e.preventDefault()}>
          <div className="fixed inset-0 z-[60]" onClick={close} />
          <div ref={pop} role="dialog" aria-label={label} style={style} className={cn("fixed z-[61] max-h-[calc(100dvh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto scrollbar-thin rounded-2xl border border-line bg-white text-ink shadow-xl", panelClass)}>
            {typeof children === "function" ? children(close) : children}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Number input that commits on blur/enter and accepts arrow-key nudges. */
export function NumberInput({ value, onChange, min, max, step = 1, suffix, className = "w-20", label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string; className?: string; label?: string }) {
  const [txt, setTxt] = useState(fmt(value));
  useEffect(() => setTxt(fmt(value)), [value]);
  const commit = (raw: string) => {
    let v = Number(raw);
    if (!Number.isFinite(v)) return setTxt(fmt(value));
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    if (v !== value) onChange(v);
    setTxt(fmt(v));
  };
  return (
    <div className={cn("flex items-center rounded-lg border border-line bg-white focus-within:border-brand", className)}>
      <input
        aria-label={label}
        className="w-full min-w-0 bg-transparent px-2 py-1.5 text-sm tabular-nums outline-none"
        value={txt}
        inputMode="decimal"
        onChange={(e) => setTxt(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit((e.target as HTMLInputElement).value);
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const d = (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
            useEditor.getState().merging(`number:${label}`, () => commit(String(Number(txt) + d)));
          }
        }}
      />
      {suffix && <span className="pr-2 text-xs text-muted">{suffix}</span>}
    </div>
  );
}
const fmt = (v: number) => String(Math.round(v * 100) / 100);

/** Range slider: `onLive` while dragging, `onDone` on release (one undo step). */
export function Slider({ value, min, max, step = 1, onLive, onDone, label }: { value: number; min: number; max: number; step?: number; onLive: (v: number) => void; onDone: () => void; label: string }) {
  return (
    <input
      type="range"
      aria-label={label}
      className="w-full accent-[#7955E9]"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onLive(Number(e.target.value))}
      onPointerUp={onDone}
      onKeyUp={onDone}
      onBlur={onDone}
    />
  );
}

/** `dot`: only a round spot of the colour (for the toolbar) instead of the button with its code. */
export function ColorInput({ value, onChange, extra = [], label = "Colour", dot }: { value: string; onChange: (c: string) => void; extra?: string[]; label?: string; dot?: boolean }) {
  const [open, setOpen] = useState(false);
  const [hex, setHex] = useState(value);
  const [recent, setRecent] = useState<string[]>([]);
  const { btn, pop, style } = usePopup(open, () => setOpen(false), dot ? "center" : "end");
  useEffect(() => setHex(value), [value]);
  useEffect(() => { if (open) setRecent(readRecent()); }, [open]);
  /** moving through the system's colour box gives many colours a second: together they are one undo step */
  const sliding = (c: string) => useEditor.getState().merging(`colour:${label}`, () => onChange(c));
  const choose = (c: string) => { onChange(c); pushRecent(c); };
  const quick = [...new Set([...extra, ...SWATCHES].map((c) => c.toUpperCase()))].slice(0, 13);
  const eyeDropper = typeof window !== "undefined" && "EyeDropper" in window;
  const swatch = (c: string, title = c) => (
    <button key={title} type="button" aria-label={title} title={title} onClick={() => choose(c)} className={cn("aspect-square w-full rounded-[5px] ring-1 ring-black/10 transition hover:z-10 hover:scale-125", c.toLowerCase() === value.toLowerCase() && "ring-2 ring-brand ring-offset-1")} style={{ background: c }} />
  );
  const row = (title: string, colors: string[]) => colors.length > 0 && (
    <div>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">{title}</p>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(13, minmax(0, 1fr))" }}>{colors.map((c) => swatch(c))}</div>
    </div>
  );
  return (
    <div className="relative shrink-0">
      {dot ? (
        <button ref={btn} type="button" title={label} aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn("grid size-8 place-items-center rounded-lg hover:bg-ink/5", open && "bg-brand/10")}>
          <span className="size-5 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.15)] ring-1 ring-line" style={{ background: value }} />
        </button>
      ) : (
        <button ref={btn} type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-medium hover:border-brand">
          <span className="size-5 rounded-md ring-1 ring-black/10" style={{ background: value }} />
          <span className="tabular-nums uppercase">{value.startsWith("#") ? value.slice(0, 7) : "Custom"}</span>
        </button>
      )}
      {/* Drawn at the end of the page, not here: this button often sits inside a <label>, and a click anywhere in a
          label also clicks its button, which opened the picker again straight after closing it. */}
      {open && createPortal(
        <div onMouseDown={keepFocus}>
          <div className="fixed inset-0 z-[62]" onClick={() => setOpen(false)} />
          <div
            ref={pop}
            role="dialog"
            aria-label="Choose a colour"
            style={style}
            className="fixed z-[63] max-h-[calc(100dvh-16px)] w-[17.5rem] max-w-[calc(100vw-16px)] space-y-2.5 overflow-y-auto rounded-2xl border border-line bg-white p-3 shadow-xl">
            {row(extra.length ? "Brand & quick colours" : "Quick colours", quick)}
            {row("Recently used", recent)}
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">All colours</p>
              <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(13, minmax(0, 1fr))" }}>
                {PALETTE_ROWS.flat().map((c) => swatch(c.hex, `${c.name} · ${c.hex}`))}
                {swatch("#FFFFFF", "White")}
                {swatch("#000000", "Black")}
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-line pt-2.5">
              <input type="color" aria-label="Pick any colour" title="Pick any colour" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => sliding(e.target.value)} onBlur={(e) => pushRecent(e.target.value)} className="size-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
              <input
                aria-label="Hex colour"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                onBlur={() => /^#[0-9a-f]{3,8}$/i.test(hex) ? choose(hex) : setHex(value)}
                onKeyDown={(e) => e.key === "Enter" && /^#[0-9a-f]{3,8}$/i.test(hex) && choose(hex)}
                className="w-full min-w-0 rounded-lg border border-line px-2 py-1 text-xs uppercase outline-none focus:border-brand"
              />
              {eyeDropper && (
                <button
                  type="button"
                  aria-label="Pick a colour from the screen"
                  title="Pick a colour from the screen"
                  onClick={async () => {
                    try {
                      const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open();
                      choose(r.sRGBHex.toUpperCase());
                    } catch { /* cancelled */ }
                  }}
                  className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-ink/70 hover:border-brand hover:text-brand"
                >
                  <Pipette className="size-4" />
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

/** Solid / linear gradient / radial gradient editor. */
export function FillEditor({ fill, onChange, brandColors = [] }: { fill: Fill; onChange: (f: Fill) => void; brandColors?: string[] }) {
  const first = fill.type === "solid" ? fill.color : fill.stops[0].color;
  const last = fill.type === "solid" ? "#FF6B4A" : fill.stops[fill.stops.length - 1].color;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-ink/5 p-0.5 text-xs font-medium">
        {(["solid", "linear", "radial"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onChange(t === "solid" ? { type: "solid", color: first } : t === "linear" ? { type: "linear", angle: fill.type === "linear" ? fill.angle : 135, stops: [{ offset: 0, color: first }, { offset: 1, color: last }] } : { type: "radial", stops: [{ offset: 0, color: first }, { offset: 1, color: last }] })}
            className={cn("rounded-md py-1 capitalize", fill.type === t ? "bg-white shadow-sm" : "text-muted hover:text-ink")}
          >
            {t === "solid" ? "Solid" : t === "linear" ? "Linear" : "Radial"}
          </button>
        ))}
      </div>
      {fill.type === "solid" ? (
        <Row label="Colour">
          <ColorInput value={fill.color} extra={brandColors} onChange={(c) => onChange({ type: "solid", color: c })} />
        </Row>
      ) : (
        <>
          <div className="h-6 rounded-md ring-1 ring-black/10" style={{ background: fillToCss(fill) }} />
          <Row label="From">
            <ColorInput value={fill.stops[0].color} extra={brandColors} onChange={(c) => onChange({ ...fill, stops: [{ ...fill.stops[0], color: c }, ...fill.stops.slice(1)] } as Fill)} />
          </Row>
          <Row label="To">
            <ColorInput value={fill.stops[fill.stops.length - 1].color} extra={brandColors} onChange={(c) => onChange({ ...fill, stops: [...fill.stops.slice(0, -1), { ...fill.stops[fill.stops.length - 1], color: c }] } as Fill)} />
          </Row>
          {fill.type === "linear" && (
            <Row label="Angle">
              <NumberInput value={fill.angle} min={0} max={360} suffix="°" onChange={(v) => onChange({ ...fill, angle: v })} label="Gradient angle" />
            </Row>
          )}
        </>
      )}
    </div>
  );
}

export function IconBtn({ label, onClick, active, disabled, children, className }: { label: string; onClick?: () => void; active?: boolean; disabled?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn("grid size-8 place-items-center rounded-lg text-ink/80 transition hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-35", active && "bg-brand/10 text-brand", className)}
    >
      {children}
    </button>
  );
}
