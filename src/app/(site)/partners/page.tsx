import type { Metadata } from "next";
import { BadgePercent, Check, Gift, MapPin } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { rupees } from "@/lib/creator-rules";
import { referralText } from "@/lib/i18n-referral";
import { getReferralConfig } from "@/lib/referral/config";
import { SAMPLE_CODE, percent } from "@/lib/referral/rules";
import { ButtonLink } from "@/components/ui/Button";
import { DarkCard } from "@/components/referral/parts";
import { LevelTable, partnerRules } from "@/components/referral/PartnerPage";

export const metadata: Metadata = pageMeta({ title: "Refer friends, affiliate and ambassador programmes", description: "Invite friends to Kalavix for free credits, earn commission as an affiliate partner, or become the Kalavix ambassador of your district.", path: "/partners" });
export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  const [user, cfg, locale] = await Promise.all([getCurrentUser(), getReferralConfig(), getLocale()]);
  const t = referralText(locale), r = cfg.refer, levels = cfg.affiliate.levels;
  const go = (path: string) => (user ? path : `/signup?next=${encodeURIComponent(path)}`);
  const refer = go("/dashboard/refer"), affiliate = go("/dashboard/refer/affiliate"), ambassador = go("/dashboard/refer/ambassador");
  const table = [
    { icon: Gift, name: t("tab.refer"), who: t("pp.referFor"), get: t("pp.referReward", { n: r.referrerCredits }), how: t("pp.referPaid"), href: refer, cta: t("pp.referCta") },
    { icon: BadgePercent, name: t("af.title"), who: `${t("pp.affFor")}. ${t("pp.affWho")}`, get: t("pp.affReward", { a: percent(levels[0].rateBps), b: percent(levels[levels.length - 1].rateBps) }), how: t("pp.moneyPaid"), href: affiliate, cta: t("pp.apply") },
    { icon: MapPin, name: t("am.title"), who: `${t("pp.ambFor")}. ${t("pp.ambWho")}`, get: t("pp.ambReward", { p: percent(cfg.ambassador.rateBps) }), how: t("pp.moneyPaid"), href: ambassador, cta: t("pp.apply") },
  ];
  const steps = ["cond.1", "cond.2", "cond.3"] as const;
  return (
    <div className="mx-auto max-w-[1120px] space-y-16 px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      <section className="max-w-2xl">
        <p className="text-sm font-bold text-coral">{t("pp.eyebrow")}</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl [text-wrap:balance]">{t("pp.title")}</h1>
        <p className="mt-4 text-lg text-muted [text-wrap:pretty]">{t("pp.sub")}</p>
      </section>

      <section aria-labelledby="refer">
        <DarkCard>
          <h2 id="refer" className="font-display text-3xl font-extrabold sm:text-4xl">{t("hero.title")}</h2>
          <p className="mt-2 max-w-2xl text-white/75">{t("hero.sub")}</p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            {([[t("hero.you"), t("creditsN", { n: r.referrerCredits })], [t("hero.friend"), t("creditsN", { n: r.friendCredits })], [t("code.sample"), SAMPLE_CODE]] as const).map(([k, v], i) => (
              <div key={k} className="rounded-3xl border border-white/10 bg-white/[0.08] p-5"><dt className="text-sm font-semibold text-white/75">{k}</dt><dd className={i === 2 ? "mt-1 font-mono text-xl font-bold tracking-wider text-sun" : "mt-1 font-display text-3xl font-extrabold text-sun"}>{v}</dd></div>
            ))}
          </dl>
          <h3 className="mt-7 font-bold">{t("cond.title")}</h3>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3">{steps.map((k, i) => <li key={k} className="text-sm text-white/80"><b className="block text-white">{i + 1}. {t(k)}</b>{t(`${k}t`, { min: rupees(r.minPaymentPaise) })}</li>)}</ol>
          <p className="mt-3 text-sm text-white/70">{t("cond.sub")}</p>
          <ButtonLink href={refer} variant="sun" className="mt-6">{t("pp.referCta")}</ButtonLink>
          {!r.enabled && <p className="mt-3 text-sm text-white/70">{t("refer.off")}</p>}
        </DarkCard>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="affiliate" className="flex flex-col rounded-[2rem] border border-line bg-white p-6 sm:p-8">
          <BadgePercent className="size-8 text-brand" /><h2 id="affiliate" className="mt-3 font-display text-2xl font-bold">{t("af.title")}</h2><p className="mb-4 mt-2 text-muted">{t("af.sub")}</p>
          <LevelTable cfg={cfg} t={t} />
          <div className="mt-auto pt-6"><ButtonLink href={affiliate}>{t("pp.apply")}</ButtonLink>{!cfg.affiliate.open && <p className="mt-2 text-sm text-muted">{t("ap.closed")}</p>}</div>
        </section>
        <section aria-labelledby="ambassador" className="flex flex-col rounded-[2rem] border border-line bg-white p-6 sm:p-8">
          <MapPin className="size-8 text-coral" /><h2 id="ambassador" className="mt-3 font-display text-2xl font-bold">{t("am.title")}</h2><p className="mt-2 text-muted">{t("am.sub")}</p>
          <p className="mt-5 font-display text-3xl font-extrabold">{t("ap.flat", { p: percent(cfg.ambassador.rateBps) })}</p><p className="mt-1 text-muted">{t("ap.flatSub")}</p>
          <div className="mt-auto pt-6"><ButtonLink href={ambassador}>{t("pp.apply")}</ButtonLink>{!cfg.ambassador.open && <p className="mt-2 text-sm text-muted">{t("ap.closed")}</p>}</div>
        </section>
      </div>

      <section aria-labelledby="compare">
        <h2 id="compare" className="font-display text-2xl font-bold">{t("pp.compare")}</h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {table.map((x) => (
            <li key={x.name} className="flex flex-col rounded-3xl border border-line bg-white p-5">
              <x.icon className="size-6 text-brand" /><h3 className="mt-2 font-bold">{x.name}</h3>
              <dl className="mt-3 space-y-3 text-sm">{([["pp.who", x.who], ["pp.reward", x.get], ["pp.paid", x.how]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{t(k)}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rules">
        <h2 id="rules" className="font-display text-2xl font-bold">{t("pp.rules")}</h2>
        <ul className="mt-4 grid gap-3 text-sm text-muted md:grid-cols-2">{partnerRules(cfg, "AFFILIATE", t).map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[#0F6B4F]" />{x}</li>)}</ul>
        <a href="/terms#referral" className="mt-5 inline-block font-semibold text-brand hover:underline">{t("pp.terms")}</a>
      </section>
    </div>
  );
}
