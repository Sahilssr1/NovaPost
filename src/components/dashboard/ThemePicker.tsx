"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun, Check } from "lucide-react";
import { cn } from "@/lib/client";
import { readTheme, saveTheme, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string; sub: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", sub: "Bright and clear", icon: Sun },
  { value: "dark", label: "Dark", sub: "Easy on the eyes at night", icon: Moon },
  { value: "system", label: "System", sub: "Match this device", icon: Monitor },
];

/** Small preview of the site in a theme ("system" shows half light / half dark). */
function Preview({ mode }: { mode: ThemeChoice }) {
  const pane = (dark: boolean) => (
    <div className={cn("flex h-full flex-1 flex-col gap-1.5 p-2", dark ? "bg-[#0c0b12]" : "bg-[#f8fafc]")}>
      <div className={cn("h-1.5 w-2/3 rounded-full", dark ? "bg-[#ecebf4]/80" : "bg-[#101828]/80")} />
      <div className={cn("flex flex-1 gap-1.5 rounded-md p-1.5", dark ? "bg-[#17151f]" : "bg-[#ffffff] shadow-sm")}>
        <div className="w-1/3 rounded bg-[#7955e9]" />
        <div className="flex flex-1 flex-col gap-1">
          <div className={cn("h-1 rounded-full", dark ? "bg-[#a19eb6]/60" : "bg-[#5f6b7a]/40")} />
          <div className={cn("h-1 w-2/3 rounded-full", dark ? "bg-[#a19eb6]/60" : "bg-[#5f6b7a]/40")} />
          <div className="mt-auto h-2 w-1/2 rounded-full bg-[#ffd447]" />
        </div>
      </div>
    </div>
  );
  return (
    <div className="flex h-20 overflow-hidden rounded-xl ring-1 ring-black/10">
      {mode === "dark" ? pane(true) : mode === "light" ? pane(false) : (<>{pane(false)}{pane(true)}</>)}
    </div>
  );
}

export function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);
  useEffect(() => {
    setChoice(readTheme());
    const on = (e: Event) => setChoice((e as CustomEvent<ThemeChoice>).detail);
    window.addEventListener("kx-theme", on);
    return () => window.removeEventListener("kx-theme", on);
  }, []);

  return (
    <section className="rounded-3xl border border-line bg-white p-5 sm:p-6 lg:col-span-2" aria-labelledby="appearance-h">
      <h2 id="appearance-h" className="font-display text-lg font-bold">Appearance</h2>
      <p className="text-sm text-muted">Choose how Kalavix looks on this device. Your designs and downloads aren&apos;t affected.</p>
      <div role="radiogroup" aria-labelledby="appearance-h" className="mt-4 grid gap-3 sm:grid-cols-3">
        {OPTIONS.map((o) => {
          const on = choice === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setChoice(o.value);
                saveTheme(o.value);
              }}
              className={cn(
                "relative rounded-2xl border-2 p-2.5 text-left transition",
                on ? "border-brand ring-4 ring-brand/15" : "border-line hover:border-ink/30",
              )}
            >
              <Preview mode={o.value} />
              <span className="mt-2.5 flex items-center gap-2 px-1">
                <o.icon className="size-4 text-muted" />
                <span className="font-semibold">{o.label}</span>
                {on && <span className="ml-auto grid size-5 place-items-center rounded-full bg-brand text-white"><Check className="size-3.5" /></span>}
              </span>
              <span className="block px-1 pb-0.5 text-xs text-muted">{o.sub}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
