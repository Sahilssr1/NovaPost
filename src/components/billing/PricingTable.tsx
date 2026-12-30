"use client";
import { FEATURES } from "@/lib/features";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Coins, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api, cn, formatINR, type ApiError } from "@/lib/client";
import { BillingForm } from "./BillingForm";
import { addInterval } from "@/lib/plan-dates";
import { formatIndia, indiaDaysUntil } from "@/lib/india-time";
import { accountText, dateLocale, dbText } from "@/lib/i18n-account";
import type { Locale } from "@/lib/i18n";
import { Rich } from "@/components/ui/Rich";

/** Plan perks about AI (e.g. "20 AI credits / month") stay hidden until AI is switched on. */
/** hides plan lines for features that are switched off (AI, team seats) */
const showFeature = (f: string) => (FEATURES.aiDesign || !/\bAI\b/.test(f)) && (FEATURES.teamSeats || !/\bseats?\b/i.test(f));

export type PlanView = { id: string; code: string; name: string; tagline: string | null; priceMonthlyPaise: number; priceYearlyPaise: number; features: string[]; highlight: boolean; monthlyCredits: number };

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Razorpay checkout. Check your internet connection."));
    document.body.appendChild(s);
  });
}

type Order = { orderId: string; amount: number; currency: string; keyId: string; title: string; user: { name: string; email: string } };

/**
 * Opens Razorpay Checkout for a membership or a credit pack, then shows the invoice. The first time, `dialog` (put it on the
 * page) asks for the customer's state, which the invoice needs.
 */
export function useCheckout(locale: Locale) {
  const toast = useToast();
  const showError = (e: unknown) => toast.error({ ...(e as object), message: dbText((e as Error).message, locale) });
  const t = accountText(locale);
  const [asking, setAsking] = useState<{ go: () => void; stop: () => void } | null>(null);
  const checkout = async (json: Record<string, unknown>, onPaid: { message: string; go: string }, done: () => void) => {
    try {
      const order = await api<Order>("/api/payments/order", { method: "POST", json });
      await loadCheckout();
      const rzp = new window.Razorpay!({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Kalavix",
        description: order.title,
        prefill: { name: order.user.name, email: order.user.email },
        theme: { color: "#7955E9" },
        handler: async (resp: Record<string, string>) => {
          try {
            const paid = await api<{ invoice: string | null }>("/api/payments/verify", { method: "POST", json: resp });
            toast.success(onPaid.message);
            // full load so the new balance / plan shows everywhere (rail, credits page)
            window.location.assign(paid.invoice ? `${paid.invoice}?paid=1` : onPaid.go);
          } catch (e) {
            showError(e);
          } finally {
            done();
          }
        },
        modal: { ondismiss: done },
      });
      rzp.on("payment.failed", () => toast.error({ message: accountText(locale)("pay.failed") }));
      rzp.open();
    } catch (e) {
      if ((e as ApiError).code === "BILLING_DETAILS") return setAsking({ go: () => void checkout(json, onPaid, done), stop: done });
      showError(e);
      done();
    }
  };
  const dialog = (
    <Modal open={!!asking} onClose={() => { asking?.stop(); setAsking(null); }} title={t("bill.title")}>
      <p className="-mt-2 mb-4 text-sm text-muted">{t("bill.once")}</p>
      <BillingForm initial={null} locale={locale} submit={t("bill.continue")} onSaved={() => { asking?.go(); setAsking(null); }} />
    </Modal>
  );
  return { checkout, dialog };
}

/** The paid plan the user is on now. */
type RunningPlan = { code: string; name: string; periodEnd: Date | string };

export function PricingTable({ plans, currentPlan, running = null, paymentsEnabled, loggedIn, locale }: { plans: PlanView[]; currentPlan: string | null; running?: RunningPlan | null; paymentsEnabled: boolean; loggedIn: boolean; locale: Locale }) {
  const t = accountText(locale);
  const longDate = (d: Date | string) => formatIndia(d, { day: "numeric", month: "long", year: "numeric" }, dateLocale(locale));
  const [yearly, setYearly] = useState(false);
  /** plan waiting for a yes in the "Renew / Switch" window */
  const [confirm, setConfirm] = useState<PlanView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();

  const { checkout, dialog } = useCheckout(locale);
  const interval = yearly ? "YEARLY" : "MONTHLY";
  const buy = async (plan: PlanView) => {
    if (!loggedIn) return router.push(`/signup?next=/pricing`);
    setConfirm(null); // the payment window can't open on top of ours
    setBusy(plan.code);
    const message = t(running?.code === plan.code ? "plan.renewed" : "plan.started", { name: plan.name });
    await checkout({ planCode: plan.code, interval }, { message, go: running?.code === plan.code ? "/dashboard/subscription" : "/dashboard/credits" }, () => setBusy(null));
  };
  const renewing = !!confirm && confirm.code === running?.code;
  // days of the current plan that end when another plan is bought (see markPaymentPaid in lib/razorpay.ts)
  const daysLeft = running ? Math.max(1, indiaDaysUntil(running.periodEnd)) : 0;

  return (
    <div>
      <div className="mx-auto mb-10 flex w-fit items-center rounded-full border border-line bg-white p-1" role="group" aria-label={t("plan.period")}>
        <button onClick={() => setYearly(false)} aria-pressed={!yearly} className={cn("rounded-full px-5 py-2 text-sm font-bold", !yearly && "bg-ink text-white")}>{t("plan.monthly")}</button>
        <button onClick={() => setYearly(true)} aria-pressed={yearly} className={cn("rounded-full px-5 py-2 text-sm font-bold", yearly && "bg-ink text-white")}>
          {t("plan.yearly")} <span className={cn("ml-1 rounded-full px-1.5 text-xs", yearly ? "bg-sun text-ink" : "bg-mint-soft text-[#0F6B4F]")}>{t("plan.save")}</span>
        </button>
      </div>
      {!paymentsEnabled && (
        <p className="mx-auto mb-8 max-w-2xl rounded-2xl bg-sun-soft px-5 py-3 text-center text-sm font-medium text-[#6B5200]">
          {t("plan.paymentsOff")}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {plans.map((p) => {
          const price = yearly ? p.priceYearlyPaise : p.priceMonthlyPaise;
          const isCurrent = currentPlan === p.code;
          return (
            <div key={p.id} className={cn("relative row-span-5 grid grid-rows-subgrid gap-y-0 rounded-[2rem] p-6 xl:px-5", p.highlight ? "bg-brand text-white shadow-lift" : "border border-line bg-white")}>
              {p.highlight && (
                <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-sun px-3 py-1 text-xs font-extrabold text-ink">
                  <Sparkles className="size-3" /> {t("plan.popular")}
                </span>
              )}
              {/* five parts on the shared rows of the grid: prices, credits, lists and buttons line up between the cards */}
              <div>
                <h2 className="font-display text-2xl font-bold">{p.name}</h2>
                <p className={cn("mt-1 text-sm", p.highlight ? "text-white/75" : "text-muted")}>{p.tagline && dbText(p.tagline, locale)}</p>
              </div>
              <div>
              <p className="mt-5 font-display text-4xl font-extrabold tracking-tight">
                {price ? formatINR(price) : "₹0"}
                <span className={cn("text-base font-semibold", p.highlight ? "text-white/70" : "text-muted")}>{price ? t(yearly ? "plan.perYear" : "plan.perMonth") : ""}</span>
              </p>
              {yearly && price > 0 && <p className={cn("text-xs", p.highlight ? "text-white/70" : "text-muted")}>≈ {formatINR(Math.round(price / 12))}{t("plan.perMonth")}</p>}
              </div>
              <p className={cn("mt-4 inline-flex w-fit items-center gap-1.5 self-start rounded-full px-3 py-1 text-sm font-bold xl:px-2.5 xl:text-xs", p.highlight ? "bg-white/15 text-sun" : "bg-sun-soft text-[#8A5A00]")}>
                <Coins className="size-4 shrink-0" /> {p.monthlyCredits > 0 ? t("plan.creditsMonth", { n: p.monthlyCredits.toLocaleString("en-IN") }) : t("plan.welcome")}
              </p>
              <ul className="mt-6 space-y-3">
                {p.features.filter(showFeature).map((f) => (
                  <li key={f} className="flex gap-2.5 text-[15px]">
                    <Check className={cn("mt-0.5 size-5 shrink-0", p.highlight ? "text-sun" : "text-[#0F7B5C]")} /> {dbText(f, locale)}
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                {running && isCurrent && price > 0 ? (
                  <>
                    <Button variant={p.highlight ? "sun" : "primary"} className="w-full" loading={busy === p.code} disabled={!paymentsEnabled || !!busy} onClick={() => setConfirm(p)}>
                      {t(yearly ? "plan.renewYear" : "plan.renewMonth")}
                    </Button>
                    <p className={cn("mt-2 text-center text-xs", p.highlight ? "text-white/75" : "text-muted")}>{t("plan.currentUntil", { date: longDate(running.periodEnd) })}</p>
                  </>
                ) : isCurrent ? (
                  <Button variant={p.highlight ? "sun" : "outline"} className="w-full" disabled>{t("plan.current")}</Button>
                ) : price === 0 ? (
                  <Button variant="outline" className="w-full" onClick={() => router.push(loggedIn ? "/dashboard" : "/signup")}>{t(loggedIn ? "plan.dashboard" : "plan.startFree")}</Button>
                ) : (
                  <Button variant={p.highlight ? "sun" : "primary"} className="w-full" loading={busy === p.code} disabled={!paymentsEnabled || !!busy} onClick={() => (running ? setConfirm(p) : buy(p))}>
                    {paymentsEnabled ? t("plan.get", { name: p.name }) : t("plan.notEnabled")}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm ? t(renewing ? "plan.renewTitle" : "plan.changeTitle", { name: confirm.name }) : ""}>
        {confirm && running && (
          <div className="space-y-4 text-[15px]">
            {renewing ? (
              <p>
                <Rich text={t("plan.renewBody", { name: confirm.name, end: longDate(running.periodEnd), time: t(yearly ? "plan.oneYear" : "plan.oneMonth"), next: longDate(addInterval(running.periodEnd, interval)) })} />
              </p>
            ) : (
              <>
                <p className="rounded-2xl bg-coral-soft p-4 text-ink">
                  <Rich text={t("plan.changeWarn", { old: running.name, days: t(daysLeft === 1 ? "plan.day" : "plan.days", { n: daysLeft }), end: longDate(running.periodEnd) })} />
                </p>
                <p><Rich text={t("plan.changeBody", { name: confirm.name, next: longDate(addInterval(new Date(), interval)) })} /></p>
                <p className="text-muted">{t("plan.changeTip", { end: longDate(running.periodEnd) })}</p>
              </>
            )}
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setConfirm(null)}>{renewing ? t("cancel") : t("plan.keep", { name: running.name })}</Button>
              <Button className="flex-1" onClick={() => buy(confirm)}>{t("plan.pay", { amount: formatINR(yearly ? confirm.priceYearlyPaise : confirm.priceMonthlyPaise) })}</Button>
            </div>
          </div>
        )}
      </Modal>
      {dialog}
    </div>
  );
}

export type PackView = { id: string; code: string; name: string; credits: number; bonus: number; pricePaise: number; highlight: boolean };

/** One-time credit recharges (Pay as you go). */
export function CreditPacks({ packs, paymentsEnabled, loggedIn, locale }: { packs: PackView[]; paymentsEnabled: boolean; loggedIn: boolean; locale: Locale }) {
  const t = accountText(locale);
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const { checkout, dialog } = useCheckout(locale);
  const buy = async (p: PackView) => {
    if (!loggedIn) return router.push(`/signup?next=/pricing%23credits`);
    setBusy(p.code);
    await checkout({ packCode: p.code }, { message: t("pack.added", { n: p.credits + p.bonus }), go: "/dashboard/credits" }, () => setBusy(null));
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {dialog}
      {packs.map((p) => {
        const total = p.credits + p.bonus;
        return (
          <div key={p.id} className={cn("relative flex flex-col items-center rounded-[1.75rem] p-6 text-center", p.highlight ? "bg-night text-white" : "border border-line bg-white")}>
            {p.highlight && <span className="absolute -top-3 rounded-full bg-sun px-3 py-1 text-xs font-extrabold text-ink">{t("pack.best")}</span>}
            <span className={cn("grid size-12 place-items-center rounded-2xl", p.highlight ? "bg-white/10 text-sun" : "bg-sun-soft text-[#8A5A00]")}><Coins className="size-6" /></span>
            <p className="mt-3 font-display text-3xl font-extrabold tabular-nums">{total.toLocaleString("en-IN")}</p>
            <p className={cn("text-sm font-semibold", p.highlight ? "text-white/70" : "text-muted")}>{t("credits")}{p.bonus > 0 ? t("pack.bonus", { n: p.bonus }) : ""}</p>
            <p className="mt-4 font-display text-2xl font-bold">{formatINR(p.pricePaise)}</p>
            <p className={cn("text-xs", p.highlight ? "text-white/60" : "text-muted")}>{t("pack.line", { price: `₹${(p.pricePaise / 100 / total).toFixed(2)}` })}</p>
            <Button variant={p.highlight ? "sun" : "outline"} className="mt-5 w-full" loading={busy === p.code} disabled={!paymentsEnabled || !!busy} onClick={() => buy(p)}>
              {t(paymentsEnabled ? "pack.recharge" : "pack.soon")}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

/** Compact one-tap recharge row (Credits page). */
export function QuickRecharge({ packs, paymentsEnabled, locale }: { packs: PackView[]; paymentsEnabled: boolean; locale: Locale }) {
  const t = accountText(locale);
  const [busy, setBusy] = useState<string | null>(null);
  const { checkout, dialog } = useCheckout(locale);
  const buy = async (p: PackView) => {
    setBusy(p.code);
    await checkout({ packCode: p.code }, { message: t("pack.added", { n: p.credits + p.bonus }), go: "/dashboard/credits" }, () => setBusy(null));
  };
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {dialog}
      {packs.map((p) => {
        const total = p.credits + p.bonus;
        return (
          <button
            key={p.id}
            type="button"
            disabled={!paymentsEnabled || !!busy}
            onClick={() => buy(p)}
            className={cn(
              "group relative flex items-center gap-3 rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60",
              p.highlight ? "border-transparent bg-[linear-gradient(135deg,#FFD447,#FFB547)] text-ink shadow-[0_10px_30px_-14px_rgb(255_181_71/0.9)]" : "border-line bg-white hover:border-sun hover:shadow-[0_10px_30px_-18px_rgb(16_24_40/0.35)]",
            )}
          >
            {p.highlight && <span className="absolute -top-2.5 right-3 rounded-full bg-night px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sun">{t("pack.best")}</span>}
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl sm:size-10", p.highlight ? "bg-white/50" : "bg-sun-soft text-[#8A5A00]")}>
              {busy === p.code ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Coins className="size-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-extrabold leading-tight tabular-nums">+{total.toLocaleString("en-IN")}</span>
              <span className={cn("block text-xs", p.highlight ? "text-ink/70" : "text-muted")}>
                {t("credits")}<span className="font-bold text-ink sm:hidden"> · {formatINR(p.pricePaise)}</span>
              </span>
            </span>
            <span className="font-display text-base font-bold max-sm:hidden">{formatINR(p.pricePaise)}</span>
          </button>
        );
      })}
    </div>
  );
}
