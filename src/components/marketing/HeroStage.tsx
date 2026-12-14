"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { thumbSrc } from "@/lib/thumbs";

type T = { id: string; title: string; width: number; height: number; thumbnailUrl: string | null; updatedAt: string | Date };

const SLOTS = [
  { className: "left-[4%] top-[14%] w-[44%] z-20", rotate: -7, delay: 0.15 },
  { className: "left-[38%] top-[2%] w-[40%] z-30", rotate: 4, delay: 0.3 },
  { className: "right-[0%] top-[30%] w-[34%] z-20", rotate: 9, delay: 0.45 },
  { className: "left-[22%] top-[52%] w-[38%] z-40", rotate: -3, delay: 0.6 },
];
const LABELS = [
  { text: "🪔 Diwali offers", className: "left-[0%] top-[4%] bg-sun text-ink", d: 0.9 },
  { text: "🍛 Restaurant promos", className: "right-[2%] top-[12%] bg-white text-ink", d: 1.05 },
  { text: "📱 WhatsApp status", className: "right-[6%] bottom-[18%] bg-mint text-ink", d: 1.2 },
  { text: "हिन्दी पोस्ट ✨", className: "left-[2%] bottom-[12%] bg-coral text-white hindi", d: 1.35 },
];

export function HeroStage({ templates }: { templates: T[] }) {
  return (
    <div className="absolute left-1/2 top-1/2 aspect-[1/1.02] w-[min(100cqw,98cqh,640px)] -translate-x-1/2 -translate-y-1/2 [container-type:inline-size]" aria-label="Example designs">
      {/* backdrop: sun disc, arch, rays */}
      <motion.div className="absolute left-1/2 top-[44%] aspect-square w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFE58A,#FFD447_45%,#FF9F43)]" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} aria-hidden />
      <motion.svg viewBox="0 0 200 200" className="absolute left-1/2 top-[44%] w-[118%] -translate-x-1/2 -translate-y-1/2 opacity-25" aria-hidden animate={{ rotate: 360 }} transition={{ duration: 120, repeat: Infinity, ease: "linear" }}>
        {Array.from({ length: 24 }).map((_, i) => (
          <path key={i} d="M100 100 L97 0 L103 0 Z" fill="#FFD447" transform={`rotate(${i * 15} 100 100)`} />
        ))}
      </motion.svg>
      <div className="absolute bottom-[4%] left-1/2 h-[30%] w-[70%] -translate-x-1/2 rounded-t-full bg-coral/90" aria-hidden />

      {templates.slice(0, 4).map((t, i) => {
        const s = SLOTS[i];
        return (
          <motion.div key={t.id} className={`absolute ${s.className}`} initial={{ opacity: 0, y: 60, rotate: s.rotate * 2 }} animate={{ opacity: 1, y: 0, rotate: s.rotate }} transition={{ duration: 0.9, delay: s.delay, ease: [0.22, 1, 0.36, 1] }}>
            <div className="animate-float" style={{ animationDelay: `${i * 1.3}s`, ["--r" as string]: "0deg" }}>
              <Link href={`/create?template=${t.id}`} prefetch={false} className="block overflow-hidden rounded-[3cqw] bg-white p-[1cqw] shadow-[0_30px_60px_-20px_rgba(10,8,40,0.6)] ring-1 ring-black/5 transition hover:scale-[1.03]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img decoding="async" loading="lazy" src={thumbSrc(t)} alt={t.title} className="w-full rounded-[2.2cqw]" style={{ aspectRatio: `${t.width}/${t.height}` }} />
              </Link>
            </div>
          </motion.div>
        );
      })}

      {LABELS.map((l) => (
        <motion.span key={l.text} className={`absolute z-50 whitespace-nowrap rounded-full px-[2.2cqw] py-[1.3cqw] text-[clamp(9px,2.3cqw,14px)] font-bold shadow-xl ${l.className}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: l.d, type: "spring", stiffness: 260, damping: 18 }}>
          {l.text}
        </motion.span>
      ))}
    </div>
  );
}
