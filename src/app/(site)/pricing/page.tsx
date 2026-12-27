import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { getCreditConfig } from "@/lib/credits";
import { razorpayConfigured } from "@/lib/razorpay";
import { CreditPacks, PricingTable } from "@/components/billing/PricingTable";
import { FAQ } from "@/components/marketing/Sections";

export const metadata: Metadata = { title: "Pricing", description: "Start free with 20 credits. Recharge from ₹19 or pick a membership with monthly credits. No subscription needed." };
export const dynamic = "force-dynamic";

const DEFAULT_MONTHLY: Record<string, number> = { LITE: 200, PLUS: 500, PRO: 1500, PREMIUM: 4000 };

export default async function PricingPage() {
  const user = await getCurrentUser();
  const [plans, packs, prices, ent] = await Promise.all([
    prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.creditPack.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getCreditConfig(),
    user ? getEntitlements(user.id) : null,
  ]);
  const paymentsEnabled = razorpayConfigured();
  const priceList = [
    { label: "Standard download", sub: "PNG, JPG or PDF", cost: prices.standard },
    { label: "HD download", sub: "2× size and bigger", cost: prices.hd },
    { label: "Premium template", sub: "Included in Plus, Pro and Premium", cost: prices.premium },
    { label: "Exclusive template", sub: "Included in Pro and Premium", cost: prices.exclusive },
    { label: "Corporate template", sub: "Included in Premium", cost: prices.corporate },
    { label: "Transparent PNG", sub: "No background", cost: prices.transparent },
    { label: "Video download", sub: "Animated reels", cost: prices.video },
  ];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-10 sm:px-6">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Pricing</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">Pay only for what you download</h1>
        <p className="mt-3 text-lg text-muted">Designing, editing and saving are always free. Start with 20 free credits, recharge from ₹19, or save more with a monthly membership. Pay securely with UPI, cards or netbanking via Razorpay.</p>
      </div>


      <h2 className="mb-6 text-center font-display text-2xl font-bold sm:text-3xl">Memberships</h2>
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
      />
      <p className="mt-4 text-center text-xs text-muted">Monthly credits reset each month and are used before your own credits. Yearly plans get their credits every month too. Prices include applicable taxes.</p>

      <section id="credits" className="mt-20 scroll-mt-24 rounded-[2.5rem] bg-[#FFF6D1] px-4 py-14 sm:px-10">
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Pay as you go</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Recharge credits</h2>
          <p className="mt-2 text-muted">No membership needed. Bought credits never expire.</p>
        </div>
        {packs.length > 0 ? <CreditPacks packs={packs.map((p) => ({ id: p.id, code: p.code, name: p.name, credits: p.credits, bonus: p.bonus, pricePaise: p.pricePaise, highlight: p.highlight }))} paymentsEnabled={paymentsEnabled} loggedIn={!!user} /> : <p className="text-center text-muted">Credit packs are coming soon.</p>}

        <div className="mx-auto mt-10 max-w-3xl rounded-3xl bg-white p-6">
          <h3 className="font-display text-lg font-bold">What a download costs</h3>
          <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
            {priceList.map((p) => (
              <li key={p.label} className="flex items-center justify-between border-b border-line py-2.5 text-sm last:border-0">
                <span>
                  <span className="font-semibold">{p.label}</span>
                  <span className="block text-xs text-muted">{p.sub}</span>
                </span>
                <span className="font-bold tabular-nums">{p.cost} credit{p.cost === 1 ? "" : "s"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Browsing, editing and saving are free. When more than one price applies to a download, only the highest counts. Downloading the same design again within {prices.freeRedownloadHours} hours is free.</p>
        </div>
      </section>

      <div className="mt-24"><FAQ /></div>
    </div>
  );
}
