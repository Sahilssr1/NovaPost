"use client";
import { useEffect, useState } from "react";
import type { Fill } from "@/lib/design/types";
import { cn } from "@/lib/client";
import { fillToCss } from "./render-utils";

export const SWATCHES = ["#7955E9", "#FF6B4A", "#FFD447", "#B9EBD5", "#FAF9F6", "#101828", "#101828", "#FFFFFF", "#E63946", "#F77F00", "#2A9D8F", "#0077B6", "#7B2CBF", "#FF8FAB", "#6A994E", "#8D6E63"];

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
            commit(String(Number(txt) + d));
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

export function ColorInput({ value, onChange, extra = [], label = "Colour" }: { value: string; onChange: (c: string) => void; extra?: string[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const swatches = [...new Set([...extra, ...SWATCHES])];
  return (
    <div className="relative">
      <button type="button" aria-label={label} onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-medium hover:border-brand">
        <span className="size-5 rounded-md ring-1 ring-black/10" style={{ background: value }} />
        <span className="tabular-nums uppercase">{value.startsWith("#") ? value.slice(0, 7) : "Custom"}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-2xl border border-line bg-white p-3 shadow-xl">
            <div className="grid grid-cols-8 gap-1.5">
              {swatches.slice(0, 24).map((c) => (
                <button key={c} type="button" aria-label={c} onClick={() => onChange(c)} className={cn("size-5 rounded-md ring-1 ring-black/10 transition hover:scale-110", c.toLowerCase() === value.toLowerCase() && "ring-2 ring-brand")} style={{ background: c }} />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input type="color" aria-label="Pick colour" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="size-8 cursor-pointer rounded border-0 bg-transparent p-0" />
              <input
                aria-label="Hex colour"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                onBlur={() => /^#[0-9a-f]{3,8}$/i.test(hex) ? onChange(hex) : setHex(value)}
                onKeyDown={(e) => e.key === "Enter" && /^#[0-9a-f]{3,8}$/i.test(hex) && onChange(hex)}
                className="w-full rounded-lg border border-line px-2 py-1 text-xs uppercase outline-none focus:border-brand"
              />
            </div>
          </div>
        </>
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
