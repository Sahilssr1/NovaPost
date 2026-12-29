"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Ruler } from "lucide-react";
import { FORMATS, type FormatDef } from "@/lib/design/formats";
import { DynamicIcon, isBrandIcon } from "@/components/ui/DynamicIcon";

/** Gradient per format; the tile is drawn in the format's real shape. */
const ART: Record<string, [string, string]> = {
  "instagram-post": ["#F9A03F", "#D6246E"],
  "instagram-portrait": ["#FFC15E", "#E0457B"],
  "instagram-story": ["#A445E8", "#F0457F"],
  "facebook-post": ["#4F8DF7", "#1E4FD8"],
  "whatsapp-status": ["#3ED39A", "#0E9F6E"],
  "youtube-thumbnail": ["#FF5A5F", "#D7192A"],
  "business-poster": ["#FFB627", "#F0661F"],
  "festival-greeting": ["#FF8A3D", "#E3206A"],
  flyer: ["#3FD3E8", "#5B5BF0"],
  "visiting-card": ["#9B6BFF", "#6A2FE0"],
  banner: ["#2BC4B4", "#1C8FE0"],
  invitation: ["#F778B8", "#C0267A"],
  presentation: ["#FF9F43", "#F06418"],
  reel: ["#EE6BF5", "#9B3FF0"],
  "video-post": ["#8F7BFF", "#5B3FE0"],
};

function FormatArt({ f }: { f: FormatDef }) {
  // social formats: just the brand's own logo, no tile around it
  if (isBrandIcon(f.icon) && !f.video)
    return <DynamicIcon name={f.icon} className="size-12 transition duration-200 group-hover:-translate-y-1 group-hover:rotate-[-3deg]" />;
  const r = f.width / f.height;
  // Fit inside 68×60, never thinner than 26px.
  const w = r >= 68 / 60 ? 68 : Math.round(60 * r);
  const h = Math.max(26, Math.round(w / r));
  const [a, b] = ART[f.key] ?? ["#9B7BFF", "#6A4BE0"];
  const print = f.group === "print" || f.key === "presentation";
  return (
    <span
      className="relative grid place-items-center overflow-hidden rounded-[7px] text-white shadow-[0_6px_14px_-6px_rgba(20,10,60,0.45)] transition duration-200 group-hover:-translate-y-1 group-hover:rotate-[-3deg] group-hover:shadow-[0_10px_18px_-6px_rgba(20,10,60,0.5)]"
      style={{ width: w, height: h, background: `linear-gradient(140deg, ${a}, ${b})` }}
    >
      {/* soft shine */}
      <span className="pointer-events-none absolute -left-1/4 -top-1/2 h-full w-[150%] rotate-12 bg-white/20 blur-[2px]" />
      {print && h >= 30 && (
        <span className="absolute left-[14%] top-[18%] flex w-[46%] flex-col gap-[3px]">
          <span className="h-[3px] w-full rounded-full bg-white/85" />
          <span className="h-[3px] w-2/3 rounded-full bg-white/60" />
        </span>
      )}
      <DynamicIcon name={f.video ? "Play" : f.icon} className={`relative drop-shadow-sm ${isBrandIcon(f.icon) && !f.video ? (h < 30 ? "size-5" : "size-7") : h < 30 ? "size-3.5" : "size-5"} ${f.video ? "fill-white" : ""}`} strokeWidth={2.4} />
      {f.key === "flyer" && <span className="absolute bottom-1 right-1.5 text-[9px] font-extrabold leading-none">A4</span>}
    </span>
  );
}

export function FormatShortcuts({ locale, createLabel }: { locale: "en" | "hi"; createLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { el.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);

  const go = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.75, behavior: "smooth" });
  const item = "group flex w-[108px] shrink-0 snap-start flex-col items-center gap-2.5 rounded-2xl px-1 pb-1 pt-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-brand";

  return (
    <div className="relative">
      <div ref={ref} className="-mx-4 flex snap-x scroll-px-4 gap-1 overflow-x-auto scroll-smooth px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Link href="/create" className={item}>
          <span className="grid h-[60px] place-items-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand transition group-hover:-translate-y-1 group-hover:bg-brand group-hover:text-white"><Plus className="size-6" strokeWidth={2.6} /></span>
          </span>
          <span className="text-[13px] font-semibold leading-tight">{createLabel}</span>
        </Link>
        {FORMATS.map((f) => (
          <Link key={f.key} href={`/create?format=${f.key}`} title={`${f.width} × ${f.height}`} className={item}>
            <span className="grid h-[60px] place-items-center"><FormatArt f={f} /></span>
            <span className={`text-[13px] font-semibold leading-tight ${locale === "hi" ? "hindi" : ""}`}>{locale === "hi" ? f.nameHi : f.name}</span>
          </Link>
        ))}
        <Link href="/create" className={item}>
          <span className="grid h-[60px] place-items-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-white text-ink/70 ring-1 ring-line transition group-hover:-translate-y-1"><Ruler className="size-6" /></span>
          </span>
          <span className="text-[13px] font-semibold leading-tight">Custom size</span>
        </Link>
      </div>

      {/* scroll arrows with fading edges (phones too: a cut-off item alone doesn't say "there's more") */}
      {!edge.start && (
        <>
          <span className="pointer-events-none absolute inset-y-0 -left-4 w-20 bg-gradient-to-r from-paper via-paper/80 to-transparent sm:left-0" />
          <button type="button" onClick={() => go(-1)} aria-label="Scroll left" className="absolute left-0 top-[30px] grid size-10 place-items-center rounded-full bg-white text-ink shadow-lift ring-1 ring-line transition hover:scale-105 active:scale-95">
            <ChevronLeft className="size-5" />
          </button>
        </>
      )}
      {!edge.end && (
        <>
          <span className="pointer-events-none absolute inset-y-0 -right-4 w-20 bg-gradient-to-l from-paper via-paper/80 to-transparent sm:right-0" />
          <button type="button" onClick={() => go(1)} aria-label="Scroll right" className="absolute right-0 top-[30px] grid size-10 place-items-center rounded-full bg-white text-ink shadow-lift ring-1 ring-line transition hover:scale-105 active:scale-95">
            <ChevronRight className="size-5" />
          </button>
        </>
      )}
    </div>
  );
}
