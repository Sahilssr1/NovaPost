import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { getCreditConfig } from "@/lib/credits";
import { removerConfigured } from "@/lib/remover";
import { getFlags } from "@/lib/settings";
import { razorpayConfigured } from "@/lib/razorpay";
import { CreditPacks, PricingTable } from "@/components/billing/PricingTable";
import { FAQ } from "@/components/marketing/Sections";
import { accountText } from "@/lib/i18n-account";
import { getLocale } from "@/lib/locale";
import Link from "next/link";
import { Check } from "lucide-react";
import { Rich } from "@/components/ui/Rich";

export const metadata: Metadata = pageMeta({ title: "Pricing: free to start, recharge from ₹19", description: "Designing is free and new accounts get free credits. Recharge from ₹19 or pick a monthly membership. No automatic renewal. Pay by UPI, card or netbanking.", path: "/pricing" });
export const dynamic = "force-dynamic";

const DEFAULT_MONTHLY: Record<string, number> = { LITE: 200, PLUS: 500, PRO: 1500, PREMIUM: 4000 };

export default async function PricingPage() {
  const user = await getCurrentUser();
  const locale = await getLocale();
  const t = accountText(locale);
  const [plans, packs, prices, ent, flags] = await Promise.all([
    prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.creditPack.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getCreditConfig(),
    user ? getEntitlements(user.id) : null,
    getFlags(),
  ]);
  const paymentsEnabled = razorpayConfigured();
  const priceList = [
    { label: t("cost.standard"), sub: t("cost.standardSub"), cost: prices.standard },
    { label: t("cost.hd"), sub: t("cost.hdSub"), cost: prices.hd },
    { label: t("cost.premium"), sub: t("cost.premiumSub"), cost: prices.premium },
    { label: t("cost.exclusive"), sub: t("cost.exclusiveSub"), cost: prices.exclusive },
    { label: t("cost.corporate"), sub: t("cost.corporateSub"), cost: prices.corporate },
    { label: t("cost.transparent"), sub: t("cost.transparentSub"), cost: prices.transparent },
    { label: t("cost.video"), sub: t("cost.videoSub"), cost: prices.video },
    ...(removerConfigured() && flags.aiBackgroundRemoval ? [{ label: t("cost.removeBg"), sub: t("cost.removeBgSub"), cost: prices.removeBg }] : []),
  ];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-10 sm:px-6">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">{t("price.eyebrow")}</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{t("price.title")}</h1>
        <p className="mt-3 text-lg text-muted">{t("price.sub")}</p>
      </div>


      <h2 className="mb-6 text-center font-display text-2xl font-bold sm:text-3xl">{t("price.memberships")}</h2>
      <PricingTable
        plans={plans.map((p) => {
          const limits = (p.limits ?? {}) as { monthlyCredits?: number };
          return {
            id: p.id, code: p.code, name: p.name, tagline: p.tagline, priceMonthlyPaise: p.priceMonthlyPaise, priceYearlyPaise: p.priceYearlyPaise,
            features: (p.features as string[]) ?? [], highlight: p.highlight, monthlyCredits: Number(limits.monthlyCredits ?? DEFAULT_MONTHLY[p.code] ?? 0),
          };
        })}
        currentPlan={ent?.planCode ?? null}
        running={ent?.periodEnd ? { code: ent.planCode, name: ent.planName, periodEnd: ent.periodEnd } : null}
        paymentsEnabled={paymentsEnabled}
        loggedIn={!!user}
        locale={locale}
      />
      <p className="mt-4 text-center text-xs text-muted">{t("price.note")}</p>

      <section className="mx-auto mt-10 max-w-4xl rounded-3xl border border-line bg-white p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold">{t("price.know")}</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-3 text-sm text-muted sm:grid-cols-2">
          {(["price.knowTax", "price.knowRenew", "price.knowCancel", "price.knowExpire", "price.knowMark"] as const).map((k) => (
            <li key={k} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-[#0F7B5C]" /><span className="[&_b]:text-ink"><Rich text={t(k)} /></span></li>
          ))}
        </ul>
        <Link href="/refund-policy" className="mt-4 inline-block text-sm font-bold text-brand hover:underline">{t("price.knowMore")}</Link>
      </section>

      <section id="credits" className="mt-20 scroll-mt-24 rounded-[2.5rem] bg-[#FFF6D1] px-4 py-14 sm:px-10">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">{t("price.payg")}</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("price.recharge")}</h2>
          <p className="mt-2 text-muted">{t("price.rechargeSub")}</p>
        </div>
        {packs.length > 0 ? <CreditPacks packs={packs.map((p) => ({ id: p.id, code: p.code, name: p.name, credits: p.credits, bonus: p.bonus, pricePaise: p.pricePaise, highlight: p.highlight }))} paymentsEnabled={paymentsEnabled} loggedIn={!!user} locale={locale} /> : <p className="text-center text-muted">{t("price.packsSoon")}</p>}

        <div className="mx-auto mt-10 max-w-3xl rounded-3xl bg-white p-6">
          <h3 className="font-display text-lg font-bold">{t("cost.title")}</h3>
          <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
            {priceList.map((p) => (
              <li key={p.label} className="flex items-center justify-between border-b border-line py-2.5 text-sm last:border-0">
                <span>
                  <span className="font-semibold">{p.label}</span>
                  <span className="block text-xs text-muted">{p.sub}</span>
                </span>
                <span className="font-bold tabular-nums">{p.cost} {t(p.cost === 1 ? "credit" : "credits")}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{t("price.costNote", { h: prices.freeRedownloadHours })}</p>
        </div>
      </section>

      <div className="mt-24"><FAQ locale={locale} /></div>
    </div>
  );
}
