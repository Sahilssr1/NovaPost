import { FEATURES } from "@/lib/features";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, FileText, X } from "lucide-react";
import { getBilling } from "@/lib/invoice";
import { BillingCard } from "@/components/billing/BillingForm";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { aiCreditsUsedThisMonth, formatINR, getEntitlements } from "@/lib/plans";
import { formatIndia } from "@/lib/india-time";
import { razorpayConfigured } from "@/lib/razorpay";
import { PricingTable } from "@/components/billing/PricingTable";
import { accountText, dateLocale } from "@/lib/i18n-account";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Subscription" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { PAID: "bg-mint-soft text-[#0F6B4F]", CREATED: "bg-sun-soft text-[#7A5B00]", FAILED: "bg-coral-soft text-[#C2392F]", REFUNDED: "bg-paper text-muted" };

export default async function SubscriptionPage() {
  const user = await requireUser("/dashboard/subscription");
  const locale = await getLocale();
  const t = accountText(locale);
  const [ent, plans, payments, billing, designs, kits, uploads, ai] = await Promise.all([
    getEntitlements(user.id),
    prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50, include: { plan: { select: { name: true } } } }),
    getBilling(user.id),
    prisma.design.count({ where: { userId: user.id, deletedAt: null } }),
    prisma.brandKit.count({ where: { userId: user.id } }),
    prisma.upload.aggregate({ where: { userId: user.id }, _sum: { size: true } }),
    aiCreditsUsedThisMonth(user.id),
  ]);
  const L = ent.limits;
  const usage = [
    { label: t("sub.designs"), used: designs, max: L.maxDesigns },
    { label: t("sub.kits"), used: kits, max: L.maxBrandKits },
    { label: t("sub.uploads"), used: Math.round(((uploads._sum.size ?? 0) / 1024 / 1024) * 10) / 10, max: L.uploadsMb },
    // AI credits are shown once AI is switched on
    ...(FEATURES.aiDesign ? [{ label: t("sub.ai"), used: ai, max: L.aiCreditsMonthly }] : []),
  ];
  const perks = [
    { label: t("tile.premiumSub"), on: L.premiumTemplates },
    { label: t("sub.pdf"), on: L.pdfExport },
    { label: t("sub.video"), on: L.videoExport },
    { label: t("sub.size", { n: L.maxExportScale }), on: true },
  ];

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("sub.title")}</h1>
      <p className="mb-6 mt-1 text-muted">{t("sub.sub")}</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="grain relative overflow-hidden rounded-3xl bg-brand-deep p-6 text-white">
          <div className="absolute -right-12 -top-12 size-44 rounded-full bg-coral/40 blur-2xl" aria-hidden />
          <p className="relative text-sm font-semibold text-white/70">{t("sub.current")}</p>
          <p className="relative mt-1 font-display text-4xl font-extrabold">{ent.planName}</p>
          <p className="relative mt-2 text-sm text-white/75">
            {ent.periodEnd ? t("sub.until", { date: formatIndia(ent.periodEnd, { day: "numeric", month: "long", year: "numeric" }, dateLocale(locale)) }) : t("sub.free")}
          </p>
          <ul className="relative mt-5 grid gap-2 text-sm sm:grid-cols-2">
            {perks.map((p) => (
              <li key={p.label} className={`flex items-center gap-2 ${p.on ? "" : "text-white/45"}`}>
                {p.on ? <Check className="size-4 text-mint" /> : <X className="size-4" />} {p.label}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl border border-line bg-white p-6">
          <h2 className="font-display text-lg font-bold">{t("sub.usage")}</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            {usage.map((u) => {
              const unlimited = u.max < 0;
              const pct = unlimited || u.max === 0 ? 0 : Math.min(100, (u.used / u.max) * 100);
              return (
                <div key={u.label}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{u.label}</span>
                    <span className="tabular-nums text-muted">{u.used} / {unlimited ? "∞" : u.max}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
                    <div className={`h-full rounded-full ${pct > 90 ? "bg-coral" : "bg-brand"}`} style={{ width: `${unlimited ? 4 : pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <h2 className="mb-4 mt-12 font-display text-2xl font-bold">{t(ent.periodEnd ? "sub.renewOrChange" : "sub.change")}</h2>
      <PricingTable
        plans={plans.map((p) => ({ id: p.id, code: p.code, name: p.name, tagline: p.tagline, priceMonthlyPaise: p.priceMonthlyPaise, priceYearlyPaise: p.priceYearlyPaise, features: (p.features as string[]) ?? [], highlight: p.highlight, monthlyCredits: Number(((p.limits ?? {}) as { monthlyCredits?: number }).monthlyCredits ?? 0) }))}
        currentPlan={ent.planCode}
        running={ent.periodEnd ? { code: ent.planCode, name: ent.planName, periodEnd: ent.periodEnd } : null}
        paymentsEnabled={razorpayConfigured()}
        loggedIn
        locale={locale}
      />

      <h2 className="mb-4 mt-12 font-display text-2xl font-bold">{t("sub.history")}</h2>
      {payments.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-white/60 px-6 py-8 text-center text-sm text-muted">{t("sub.none")}</p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr><th className="px-5 py-3 font-semibold">{t("sub.date")}</th><th className="px-5 py-3 font-semibold">{t("sub.plan")}</th><th className="px-5 py-3 font-semibold">{t("sub.amount")}</th><th className="px-5 py-3 font-semibold">{t("sub.status")}</th><th className="px-5 py-3 font-semibold">{t("sub.ref")}</th><th className="px-5 py-3 font-semibold">{t("sub.invoice")}</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">{formatIndia(p.createdAt, { day: "numeric", month: "short", year: "numeric" }, dateLocale(locale))}</td>
                  <td className="px-5 py-3">{p.plan ? `${p.plan.name} · ${t(p.interval === "YEARLY" ? "plan.yearly" : "plan.monthly")}` : t("sub.recharge", { n: p.credits })}</td>
                  <td className="px-5 py-3 tabular-nums">{formatINR(p.amountPaise)}</td>
                  <td className="px-5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${STATUS[p.status] ?? "bg-paper"}`}>{t(p.status === "CREATED" ? "sub.pending" : p.status === "PAID" ? "sub.paid" : p.status === "REFUNDED" ? "sub.refunded" : "sub.failed")}</span></td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{p.razorpayPaymentId ?? p.razorpayOrderId}</td>
                  <td className="px-5 py-3">{p.paidAt && <Link href={`/invoice/${p.id}`} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><FileText className="size-4" /> {t("sub.open")}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-12"><BillingCard initial={billing} locale={locale} /></div>
    </>
  );
}
