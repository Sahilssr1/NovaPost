import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { razorpayConfigured } from "@/lib/razorpay";
import { PricingTable } from "@/components/billing/PricingTable";
import { FAQ } from "@/components/marketing/Sections";

export const metadata: Metadata = { title: "Pricing", description: "Simple plans for shops, creators, growing brands and agencies. Start free." };
export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const user = await getCurrentUser();
  const [plans, ent] = await Promise.all([prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }), user ? getEntitlements(user.id) : null]);
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-10 sm:px-6">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Pricing</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">Plans that grow with you</h1>
        <p className="mt-3 text-lg text-muted">Start free. Upgrade for premium templates, print-quality exports and more AI. Pay securely with UPI, cards or netbanking via Razorpay.</p>
      </div>
      <PricingTable
        plans={plans.map((p) => ({ id: p.id, code: p.code, name: p.name, tagline: p.tagline, priceMonthlyPaise: p.priceMonthlyPaise, priceYearlyPaise: p.priceYearlyPaise, features: (p.features as string[]) ?? [], highlight: p.highlight }))}
        currentPlan={ent?.planCode ?? null}
        paymentsEnabled={razorpayConfigured()}
        loggedIn={!!user}
      />
      <div className="mt-24"><FAQ /></div>
    </div>
  );
}
