import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { BadgeIndianRupee, PenTool, ShieldCheck, Wallet } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { getCreatorConfig } from "@/lib/creators";
import { rupees } from "@/lib/creator-rules";
import { creatorText } from "@/lib/i18n-creator";
import { TIERS, TIER_INFO } from "@/lib/tiers";
import { ButtonLink } from "@/components/ui/Button";
import { Rich } from "@/components/ui/Rich";

export const metadata: Metadata = pageMeta({ title: "Become a creator and earn from your designs", description: "Design templates for Indian businesses and festivals on Kalavix and earn when paying customers download them. Paid monthly by UPI.", path: "/creators" });
export const dynamic = "force-dynamic";

const STEPS = [
  { icon: PenTool, title: "how.1", text: "how.1t" },
  { icon: ShieldCheck, title: "how.2", text: "how.2t" },
  { icon: BadgeIndianRupee, title: "how.3", text: "how.3t" },
  { icon: Wallet, title: "how.4", text: "how.4t" },
] as const;
const RULES = ["rule.own", "rule.blank", "rule.paid", "rule.hold", "rule.pan", "rule.no"] as const;

export default async function CreatorsPage() {
  const [user, cfg, locale] = await Promise.all([getCurrentUser(), getCreatorConfig(), getLocale()]);
  const t = creatorText(locale);
  const hi = locale === "hi";
  const cta = user ? "/dashboard/creator" : "/signup?next=/dashboard/creator";
  const values = { days: cfg.holdDays, min: rupees(cfg.minPayoutPaise), percent: cfg.sharePercent };
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      <section className="max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-wide text-coral">{t("eyebrow")}</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl [text-wrap:balance]">{t("title")}</h1>
        <p className="mt-4 text-lg text-muted [text-wrap:pretty]">{t("sub")}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink href={cta} size="lg">{t(cfg.enabled ? "applyCta" : "seePage")}</ButtonLink>
        </div>
        {!cfg.enabled && <p className="mt-3 text-sm text-muted">{t("paused")}</p>}
      </section>

      <section aria-labelledby="how" className="mt-16">
        <h2 id="how" className="font-display text-2xl font-bold">{t("how")}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-card border border-line bg-white p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-deep"><s.icon className="size-5" /></span>
              <h3 className="mt-4 font-bold">{i + 1}. {t(s.title)}</h3>
              <p className="mt-1 text-sm text-muted">{t(s.text, values)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="earn" className="mt-16 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 id="earn" className="font-display text-2xl font-bold">{t("earn")}</h2>
          <p className="mt-2 text-muted">{t("earn.sub")}</p>
          <table className="mt-5 w-full overflow-hidden rounded-card border border-line bg-white text-left">
            <thead className="bg-paper text-sm text-muted"><tr><th className="px-4 py-3 font-semibold">{t("earn.tier")}</th><th className="px-4 py-3 text-right font-semibold">{t("earn.max")}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {TIERS.map((x) => (
                <tr key={x}><td className="px-4 py-3"><span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ring-1 ring-line ${TIER_INFO[x].dot}`} />{hi ? TIER_INFO[x].labelHi : TIER_INFO[x].label}</span></td><td className="px-4 py-3 text-right font-bold tabular-nums">{t("upTo", { amount: rupees(cfg.royaltyPaise[x]) })}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-sm text-muted [&_b]:text-ink"><Rich text={t("earn.share", values)} /></p>
        </div>
        <div className="rounded-card border border-line bg-white p-6">
          <h2 className="font-display text-xl font-bold">{t("rules")}</h2>
          <ul className="mt-4 space-y-3 text-sm text-muted [&_b]:text-ink">
            {RULES.map((r) => <li key={r}><Rich text={t(r, values)} /></li>)}
          </ul>
          <Link href="/terms#creators" className="mt-5 inline-block text-sm font-semibold text-brand hover:underline">{t("rule.terms")}</Link>
        </div>
      </section>
    </div>
  );
}
