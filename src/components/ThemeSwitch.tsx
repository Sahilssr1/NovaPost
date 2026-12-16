"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/client";
import { readTheme, saveTheme, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/**
 * Compact light / dark / system switch. `onDark` is for dark surfaces (the admin sidebar), which stay
 * dark in both themes. `withLabels` shows the words next to the icons.
 */
export function ThemeSwitch({ onDark = false, withLabels = false, className }: { onDark?: boolean; withLabels?: boolean; className?: string }) {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);
  useEffect(() => {
    setChoice(readTheme());
    const on = (e: Event) => setChoice((e as CustomEvent<ThemeChoice>).detail);
    window.addEventListener("kx-theme", on);
    return () => window.removeEventListener("kx-theme", on);
  }, []);

  return (
    <div role="radiogroup" aria-label="Theme" className={cn("flex rounded-xl p-0.5", onDark ? "bg-white/[0.06]" : "border border-line", className)}>
      {OPTIONS.map((o) => {
        const on = choice === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            title={o.label}
            onClick={() => {
              setChoice(o.value);
              saveTheme(o.value);
            }}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-[10px] py-1.5 text-xs font-semibold transition",
              "px-2",
              onDark
                ? on ? "bg-white/15 text-white" : "text-white/55 hover:text-white"
                : on ? "bg-brand text-white shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            <o.icon className="size-4" aria-hidden />
            {withLabels && <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
