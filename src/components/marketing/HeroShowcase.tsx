"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { PartyPopper, Store, Instagram, Clapperboard, Printer } from "lucide-react";
import { thumbSrc } from "@/lib/thumbs";
import { cn } from "@/lib/client";

type T = { id: string; title: string; width: number; height: number; thumbnailUrl: string | null; updatedAt: string | Date };
export type ShowcaseTab = { key: "festivals" | "business" | "social" | "video" | "print"; label: string; href: string; templates: T[] };

const ICONS = { festivals: PartyPopper, business: Store, social: Instagram, video: Clapperboard, print: Printer };
const TINT = { festivals: "bg-coral", business: "bg-brand", social: "bg-[#C13584]", video: "bg-night", print: "bg-[#0F7B5C]" };

/**
 * Category tabs + a fanned "hand of cards" deck that rises from the bottom
 * edge of the hero. Sizes use container units so the deck always fills
 * whatever height is left on screen.
 */
export function HeroShowcase({ tabs }: { tabs: ShowcaseTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const tab = tabs.find((t) => t.key === active) ?? tabs[0];
  if (!tab) return null;
  const cards = tab.templates.slice(0, 5);
  const mid = (cards.length - 1) / 2;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Design categories" className="mx-auto flex max-w-full gap-1.5 overflow-x-auto rounded-full bg-white/70 p-1 shadow-[0_10px_30px_-18px_rgba(121,85,233,0.6)] ring-1 ring-brand/10 backdrop-blur scrollbar-none">
        {tabs.map((t) => {
          const Icon = ICONS[t.key];
          const on = t.key === tab.key;
          return (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => setActive(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-[clamp(0.3rem,1svh,0.5rem)] text-[clamp(0.78rem,1.7svh,0.9rem)] font-semibold transition sm:px-4",
                on ? "bg-ink text-white" : "text-ink/70 hover:bg-ink/5 hover:text-ink",
              )}
            >
              <span className={cn("grid size-5 place-items-center rounded-full text-white", on ? TINT[t.key] : "bg-ink/25")}>
                <Icon className="size-3" />
              </span>
              {t.label}
            </button>
          );
        })}
      </div>

      {/* deck area: whatever is left of the screen */}
      <div className="relative mt-[clamp(0.5rem,2svh,1.25rem)] min-h-0 flex-1 overflow-hidden [container-type:size] [@media(max-height:560px)_and_(max-width:1023px)]:hidden">
        <div className="absolute inset-0 [--w:min(40cqw,84cqh)] sm:[--w:min(25cqw,84cqh)] lg:[--w:min(17cqw,86cqh)]">
          <AnimatePresence mode="popLayout" initial={true}>
            {cards.map((c, i) => {
              const off = i - mid;
              return (
                <motion.div
                  key={`${tab.key}-${c.id}`}
                  className="absolute bottom-0 w-[var(--w)] origin-bottom"
                  style={{ left: `calc(50% - var(--w) / 2 + ${off} * var(--w) * 0.86)`, zIndex: 10 - Math.abs(Math.round(off * 2)) }}
                  initial={{ y: "70%", opacity: 0, rotate: off * 2 }}
                  animate={{ y: `${8 + Math.abs(off) * 8}%`, opacity: 1, rotate: off * 6 }}
                  exit={{ y: "80%", opacity: 0, transition: { duration: 0.25 } }}
                  transition={{ type: "spring", stiffness: 140, damping: 18, delay: 0.05 + Math.abs(off) * 0.07 }}
                  whileHover={{ y: `${Math.abs(off) * 8}%`, transition: { duration: 0.2 } }}
                >
                  <Link href={`/create?template=${c.id}`} prefetch={false} className="group block rounded-[min(1.4rem,2.4cqw)] bg-white p-[min(0.5rem,1cqw)] shadow-[0_30px_60px_-25px_rgba(32,33,36,0.45)] ring-1 ring-black/5" aria-label={`Use template: ${c.title}`}>
                    <div className="relative aspect-[4/5] overflow-hidden rounded-[min(1rem,1.8cqw)] bg-paper">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumbSrc(c)} alt="" className="absolute inset-0 size-full object-cover object-top" loading={i === 2 ? "eager" : "lazy"} />
                      <span className="absolute inset-x-2 bottom-2 translate-y-2 rounded-full bg-white/95 py-1.5 text-center text-xs font-bold text-ink opacity-0 shadow transition group-hover:translate-y-0 group-hover:opacity-100">Edit this</span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        {/* soft fade into the hero's bottom edge */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[12%] bg-gradient-to-t from-[#F4F1FF] to-transparent" aria-hidden />
        <Link href={tab.href} className="absolute bottom-3 right-3 z-30 hidden rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-brand shadow ring-1 ring-brand/15 backdrop-blur hover:bg-white sm:block">
          See all {tab.label.toLowerCase()} →
        </Link>
      </div>
    </div>
  );
}
