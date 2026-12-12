"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowRight, TrendingUp } from "lucide-react";

const SUGGEST = [
  "Diwali offer post", "Diwali wishes", "Good morning Hindi", "Restaurant menu offer", "Real estate new launch", "Admission open", "Eid Mubarak",
  "Republic Day", "Holi wishes", "Gym membership", "Salon bridal package", "Jewellery wedding collection", "Birthday invitation", "Wedding invitation",
  "We are hiring", "Grand opening", "YouTube thumbnail", "Visiting card", "Christmas", "New Year 2027", "Makar Sankranti", "Flash sale",
];

export function HeroSearch({ placeholder, popularLabel, variant = "dark" }: { placeholder: string; popularLabel: string; variant?: "dark" | "light" }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [idx, setIdx] = useState(-1);
  const matches = useMemo(() => (q.trim() ? SUGGEST.filter((s) => s.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : SUGGEST.slice(0, 6)), [q]);
  const go = (term: string) => router.push(`/templates?q=${encodeURIComponent(term.trim())}`);

  return (
    <div className={`relative ${variant === "light" ? "mx-auto max-w-3xl" : "max-w-xl"}`}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(idx >= 0 ? matches[idx] : q);
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute left-4 sm:left-5 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setIdx(-1);
          }}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setIdx((i) => Math.min(matches.length - 1, i + 1));
            if (e.key === "ArrowUp") setIdx((i) => Math.max(-1, i - 1));
          }}
          placeholder={placeholder}
          aria-label="Search templates"
          aria-autocomplete="list"
          aria-expanded={focus}
          className={`h-[clamp(3rem,7svh,4rem)] w-full rounded-2xl border-0 bg-white pl-12 pr-[7.5rem] text-[15px] sm:pl-14 sm:pr-36 sm:text-base text-ink ${variant === "light" ? "shadow-[0_18px_40px_-24px_rgba(121,85,233,0.55)] ring-2 ring-brand/25 focus:ring-brand/60" : "shadow-[0_20px_50px_-20px_rgba(0,0,0,0.5)] ring-4 ring-white/20 focus:ring-sun/60"} outline-none placeholder:text-muted/80`}
        />
        <button className="absolute right-2 top-1/2 inline-flex h-[calc(100%-1rem)] -translate-y-1/2 items-center gap-1.5 rounded-xl bg-coral px-3.5 sm:px-5 font-bold text-white transition hover:brightness-95">
          Search <ArrowRight className="size-4" />
        </button>
      </form>
      {focus && matches.length > 0 && (
        <ul className="absolute inset-x-0 top-[calc(100%+8px)] z-20 overflow-hidden rounded-2xl bg-white py-2 text-ink shadow-2xl" role="listbox">
          {!q && <li className="px-5 pb-1 pt-1 text-xs font-bold uppercase tracking-wider text-muted">{popularLabel}</li>}
          {matches.map((m, i) => (
            <li key={m} role="option" aria-selected={i === idx}>
              <button type="button" onMouseDown={() => go(m)} className={`flex w-full items-center gap-3 px-5 py-2.5 text-left text-[15px] hover:bg-paper ${i === idx ? "bg-paper" : ""}`}>
                <TrendingUp className="size-4 text-coral" /> {m}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
