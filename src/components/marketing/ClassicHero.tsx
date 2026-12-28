import { Wand2 } from "lucide-react";
import type { MessageKey } from "@/lib/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { HeroSearch } from "@/components/marketing/HeroSearch";
import { HeroShowcase, type ShowcaseTab } from "@/components/marketing/HeroShowcase";
import { Mandala } from "@/components/marketing/Mandala";

/**
 * The original landing hero (deep violet, fanned card deck), kept as it was before the scroll story.
 * Shown when LANDING_DESIGN=classic in .env, or at /?design=classic. Git tag: landing-classic-2026-12-17.
 */
export function ClassicHero({ t, locale, showcase, startHref, searchText }: { searchText: string; t: (k: MessageKey) => string; locale: "en" | "hi"; showcase: ShowcaseTab[]; startHref: string }) {
  return (
    <>
      {/* ── Hero: centred headline + category tabs + fanned card deck; exactly one screen tall ── */}
      {/* Pulled up under the (transparent) navbar so both read as one block */}
      <section data-hero-dark className="-mt-[72px] flex h-[100svh] min-h-[592px] flex-col">
        <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-b-[1.75rem] bg-[linear-gradient(180deg,#160C3D_0%,#24135F_45%,#341C86_100%)] sm:rounded-b-[3rem]">
          {/* rangoli dot lattice + colour glows */}
          <div className="absolute inset-0 opacity-[0.22] [background-image:radial-gradient(#FFD447_0.9px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_top,black_10%,transparent_65%)]" aria-hidden />
          <div className="absolute -left-24 top-10 size-72 rounded-full bg-brand/45 blur-[90px]" aria-hidden />
          <div className="absolute -right-20 top-0 size-80 rounded-full bg-coral/30 blur-[100px]" aria-hidden />
          <div className="absolute bottom-0 left-1/2 h-1/2 w-[70%] -translate-x-1/2 rounded-full bg-[#FF4F8B]/20 blur-[110px]" aria-hidden />
          <Mandala className="absolute -left-20 top-28 size-64 text-sun/[0.12] animate-[spin_90s_linear_infinite] motion-reduce:animate-none max-md:hidden" />
          <Mandala className="absolute -bottom-20 -right-16 size-72 text-coral/[0.16] animate-[spin_120s_linear_infinite_reverse] motion-reduce:animate-none max-md:hidden" />

          <div className="relative flex min-h-0 flex-1 flex-col px-4 pt-[calc(72px+clamp(0.5rem,3.5svh,2.75rem))] sm:px-10">
            <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-[clamp(0.72rem,1.6svh,0.85rem)] font-semibold text-sun ring-1 ring-white/15">
                <span className="size-2 rounded-full bg-coral" /> {t("hero.eyebrow")}
              </span>
              <h1 className={`mt-[clamp(0.5rem,2svh,1.25rem)] font-display text-[clamp(2rem,min(7.4vw,7.6svh),4.75rem)] font-extrabold leading-[1] tracking-[-0.035em] text-white ${locale === "hi" ? "hindi leading-[1.15]" : ""}`}>
                {t("hero.title1")}{" "}
                <span className="relative inline-block -rotate-2 rounded-[0.3em] bg-coral px-[0.22em] pb-[0.06em] text-white shadow-[0.08em_0.08em_0_#0B0620]">
                  {t("hero.title2")}
                </span>
                <br />
                <span className="bg-[linear-gradient(90deg,#FFD447,#FF9A3D)] bg-clip-text text-transparent">{t("hero.title3")}</span>
              </h1>
              <p className="mt-[clamp(0.5rem,1.8svh,1.1rem)] line-clamp-3 max-w-2xl text-[clamp(0.9rem,2svh,1.15rem)] text-white/70 [text-wrap:pretty] sm:line-clamp-2">{t("hero.sub")}</p>
              <div className="mt-[clamp(0.7rem,2.4svh,1.5rem)] flex w-full max-w-2xl flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1"><HeroSearch placeholder={searchText} popularLabel={t("hero.popular")} searchLabel={t("common.search")} variant="light" /></div>
                <ButtonLink href={startHref} variant="sun" className="!h-[clamp(3rem,7svh,4rem)] shrink-0 !rounded-2xl !px-6 max-sm:hidden">
                  <Wand2 className="size-5" /> {t("hero.create")}
                </ButtonLink>
              </div>
            </div>
            <div className="mt-[clamp(0.75rem,2.6svh,1.75rem)] flex min-h-0 flex-1 flex-col">
              <HeroShowcase tabs={showcase} />
            </div>
          </div>
        </div>
      </section>

    </>
  );
}
