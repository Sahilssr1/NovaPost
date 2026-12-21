"use client";
import { useState } from "react";
import Link from "next/link";
import { Heart, Crown, Gem, Building2, Play } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { thumbSrc } from "@/lib/thumbs";
import { TIER_INFO, asTier } from "@/lib/tiers";
export { thumbSrc };

const TIER_ICON = { PREMIUM: Crown, EXCLUSIVE: Gem, CORPORATE: Building2 } as const;

export type CardTemplate = {
  id: string;
  slug: string;
  title: string;
  format: string;
  kind: string;
  width: number;
  height: number;
  isPremium: boolean;
  tier?: string;
  thumbnailUrl: string | null;
  updatedAt: string | Date;
  languageCode?: string;
  category?: { name: string; nameHi?: string | null } | null;
  festival?: { name: string } | null;
  industry?: { name: string } | null;
  favorite?: boolean;
};


export function TemplateCard({ t, layout = "grid", labels }: { t: CardTemplate; layout?: "grid" | "list"; labels?: { use: string; free: string; premium: string } }) {
  const [fav, setFav] = useState(!!t.favorite);
  const [loaded, setLoaded] = useState(false);
  const toast = useToast();
  const L = labels ?? { use: "Use template", free: "Free", premium: "Premium" };
  const toggleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    const prev = fav;
    setFav(!prev);
    try {
      const r = await api<{ favorite: boolean }>("/api/favorites", { method: "POST", json: { templateId: t.id } });
      setFav(r.favorite);
    } catch (err) {
      setFav(prev);
      toast.error(err);
    }
  };
  const meta = t.festival?.name ?? t.industry?.name ?? t.category?.name ?? "";
  const tier = asTier(t.tier, t.isPremium);
  const paid = tier !== "ESSENTIALS";
  // the Premium badge keeps the translated label; other tiers use their names
  const tierLabel = tier === "PREMIUM" ? L.premium : TIER_INFO[tier].label;
  const TierIcon = paid ? TIER_ICON[tier as keyof typeof TIER_ICON] : null;

  if (layout === "list") {
    return (
      <div className="flex items-center gap-4 rounded-2xl border border-line bg-white p-3 transition hover:shadow-card">
        <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img decoding="async" src={thumbSrc(t)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{t.title}</p>
          <p className="text-sm text-muted">{meta} · {t.width}×{t.height}</p>
          <div className="mt-1.5 flex gap-1.5">
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", TIER_INFO[tier].badge)}>{paid ? tierLabel : TIER_INFO.ESSENTIALS.label}</span>
            {t.kind === "VIDEO" && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand">Video</span>}
          </div>
        </div>
        <button onClick={toggleFav} className="rounded-full p-2 hover:bg-ink/5" aria-label={fav ? "Remove from favourites" : "Add to favourites"} aria-pressed={fav}>
          <Heart className={cn("size-5", fav ? "fill-coral text-coral" : "text-muted")} />
        </button>
        <Link href={`/create?template=${t.id}`} prefetch={false} className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-deep">
          {L.use}
        </Link>
      </div>
    );
  }

  return (
    <div className="group mb-4 break-inside-avoid">
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-white shadow-card ring-1 ring-ink/5 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-lift">
        {/* the whole picture opens the template: one tap on phones (the button below only shows on hover) */}
        <Link href={`/create?template=${t.id}`} prefetch={false} tabIndex={-1} aria-label={`${L.use}: ${t.title}`} className="relative block w-full" style={{ aspectRatio: `${t.width} / ${t.height}` }}>
          {!loaded && <div className="skeleton absolute inset-0" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbSrc(t)} alt={t.title} loading="lazy" decoding="async" onLoad={() => setLoaded(true)} className="absolute inset-0 size-full object-cover" />
        </Link>
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex gap-1.5">
          {paid && TierIcon && (
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold shadow", TIER_INFO[tier].badge)}>
              <TierIcon className="size-3" /> {tierLabel}
            </span>
          )}
          {t.kind === "VIDEO" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-night/85 px-2 py-0.5 text-[11px] font-bold text-white">
              <Play className="size-3 fill-white" /> Video
            </span>
          )}
        </div>
        <button
          onClick={toggleFav}
          className={cn("absolute right-2.5 top-2.5 grid size-9 place-items-center rounded-full bg-white shadow transition-opacity", fav ? "opacity-100" : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100")}
          aria-label={fav ? "Remove from favourites" : "Add to favourites"}
          aria-pressed={fav}
        >
          <Heart className={cn("size-4.5", fav ? "fill-coral text-coral" : "text-ink")} />
        </button>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-night/80 to-transparent p-3 pt-10 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
          <Link href={`/create?template=${t.id}`} prefetch={false} className="pointer-events-auto block rounded-full bg-white py-2 text-center text-sm font-bold text-ink hover:bg-sun">
            {L.use}
          </Link>
        </div>
      </div>
      <div className="mt-2 px-1">
        <p className="truncate text-sm font-semibold">{t.title}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          {!paid && <span className="font-bold text-[#0F7B5C]">{TIER_INFO.ESSENTIALS.label}</span>}
          {!paid && meta && <span>·</span>}
          <span className="truncate">{meta}</span>
        </p>
      </div>
    </div>
  );
}
