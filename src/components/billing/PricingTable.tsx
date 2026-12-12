"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { api, cn, formatINR } from "@/lib/client";

export type PlanView = { id: string; code: string; name: string; tagline: string | null; priceMonthlyPaise: number; priceYearlyPaise: number; features: string[]; highlight: boolean };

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

export function PricingTable({ plans, currentPlan, paymentsEnabled, loggedIn }: { plans: PlanView[]; currentPlan: string | null; paymentsEnabled: boolean; loggedIn: boolean }) {
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();

  const buy = async (plan: PlanView) => {
    if (!loggedIn) return router.push(`/signup?next=/pricing`);
    setBusy(plan.code);
    try {
      const order = await api<{ orderId: string; amount: number; currency: string; keyId: string; planName: string; user: { name: string; email: string } }>("/api/payments/order", {
        method: "POST",
        json: { planCode: plan.code, interval: yearly ? "YEARLY" : "MONTHLY" },
      });
      await loadCheckout();
      const rzp = new window.Razorpay!({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Kalavix",
        description: `${order.planName} — ${yearly ? "yearly" : "monthly"}`,
        prefill: { name: order.user.name, email: order.user.email },
        theme: { color: "#7955E9" },
        handler: async (resp: Record<string, string>) => {
          try {
            await api("/api/payments/verify", { method: "POST", json: resp });
            toast.success(`You're on ${order.planName} now. Enjoy!`);
            router.push("/dashboard/subscription");
            router.refresh();
          } catch (e) {
            toast.error(e);
          }
        },
        modal: { ondismiss: () => setBusy(null) },
      });
      rzp.on("payment.failed", () => toast.error({ message: "Payment failed. No money was taken — please try again." }));
      rzp.open();
    } catch (e) {
      toast.error(e);
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="mx-auto mb-10 flex w-fit items-center rounded-full border border-line bg-white p-1" role="group" aria-label="Billing period">
        <button onClick={() => setYearly(false)} aria-pressed={!yearly} className={cn("rounded-full px-5 py-2 text-sm font-bold", !yearly && "bg-ink text-white")}>Monthly</button>
        <button onClick={() => setYearly(true)} aria-pressed={yearly} className={cn("rounded-full px-5 py-2 text-sm font-bold", yearly && "bg-ink text-white")}>
          Yearly <span className={cn("ml-1 rounded-full px-1.5 text-xs", yearly ? "bg-sun text-ink" : "bg-mint-soft text-[#0F6B4F]")}>save ~16%</span>
        </button>
      </div>
      {!paymentsEnabled && (
        <p className="mx-auto mb-8 max-w-2xl rounded-2xl bg-sun-soft px-5 py-3 text-center text-sm font-medium text-[#6B5200]">
          Online payments aren&apos;t switched on for this installation yet. Paid plans can be assigned by an administrator in the meantime.
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => {
          const price = yearly ? p.priceYearlyPaise : p.priceMonthlyPaise;
          const isCurrent = currentPlan === p.code;
          return (
            <div key={p.id} className={cn("relative flex flex-col rounded-[2rem] p-7", p.highlight ? "bg-brand text-white shadow-lift" : "border border-line bg-white")}>
              {p.highlight && (
                <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-sun px-3 py-1 text-xs font-extrabold text-ink">
                  <Sparkles className="size-3" /> Most popular
                </span>
              )}
              <h2 className="font-display text-2xl font-bold">{p.name}</h2>
              <p className={cn("mt-1 text-sm", p.highlight ? "text-white/75" : "text-muted")}>{p.tagline}</p>
              <p className="mt-6 font-display text-5xl font-extrabold tracking-tight">
                {price ? formatINR(price) : "₹0"}
                <span className={cn("text-base font-semibold", p.highlight ? "text-white/70" : "text-muted")}>{price ? (yearly ? "/year" : "/month") : ""}</span>
              </p>
              {price > 0 && <p className={cn("text-xs", p.highlight ? "text-white/60" : "text-muted")}>Prices include applicable taxes as configured by admin.</p>}
              <ul className="mt-6 flex-1 space-y-3">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[15px]">
                    <Check className={cn("mt-0.5 size-5 shrink-0", p.highlight ? "text-sun" : "text-[#0F7B5C]")} /> {f}
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                {isCurrent ? (
                  <Button variant={p.highlight ? "sun" : "outline"} className="w-full" disabled>Your current plan</Button>
                ) : price === 0 ? (
                  <Button variant="outline" className="w-full" onClick={() => router.push(loggedIn ? "/dashboard" : "/signup")}>{loggedIn ? "Go to dashboard" : "Start free"}</Button>
                ) : (
                  <Button variant={p.highlight ? "sun" : "primary"} className="w-full" loading={busy === p.code} disabled={!paymentsEnabled || !!busy} onClick={() => buy(p)}>
                    {paymentsEnabled ? `Get ${p.name}` : "Payments not enabled"}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
