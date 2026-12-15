import type { Metadata } from "next";
import { Coins, Crown, Gift, Minus, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCreditConfig, getWallet } from "@/lib/credits";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Credits" };
export const dynamic = "force-dynamic";

const REASON: Record<string, { label: string; icon: typeof Coins }> = {
  SIGNUP_BONUS: { label: "Welcome bonus", icon: Gift },
  DOWNLOAD: { label: "Download", icon: Minus },
  MONTHLY: { label: "Monthly plan credits", icon: RefreshCw },
  RECHARGE: { label: "Recharge", icon: Plus },
  ADMIN: { label: "Adjusted by Kalavix", icon: ShieldCheck },
};

const fmt = (d: Date) => d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default async function CreditsPage() {
  const user = await requireUser("/dashboard/credits");
  const wallet = await getWallet(user.id); // first: it may add this month's entry to the history
  const [prices, history] = await Promise.all([
    getCreditConfig(),
    prisma.creditTxn.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  const priceList = [
    { label: "Standard download (PNG, JPG, PDF)", cost: prices.standard },
    { label: "HD download (2× and bigger)", cost: prices.hd },
    { label: "Premium template", cost: prices.premium },
    { label: "Transparent PNG", cost: prices.transparent },
    { label: "Video download", cost: prices.video },
  ];
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Credits</h1>
      <p className="mb-6 mt-1 text-muted">Browsing, editing and saving are always free. Credits are used only when you download.</p>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(140deg,#24135F,#3B2290)] p-6 text-white sm:p-8">
          <div className="absolute -right-10 -top-10 size-48 rounded-full bg-coral/30 blur-3xl" aria-hidden />
          <p className="relative text-sm font-semibold text-white/70">Your balance</p>
          <p className="relative mt-1 flex items-baseline gap-2 font-display text-6xl font-extrabold tabular-nums">
            {wallet.total}
            <span className="text-lg font-bold text-sun">credits</span>
          </p>
          <dl className="relative mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-white/10 p-3">
              <dt className="text-white/65">Your credits</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{wallet.credits}</dd>
              <dd className="text-xs text-white/60">Never expire</dd>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <dt className="text-white/65">{wallet.planName} plan</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{wallet.planCredits}</dd>
              <dd className="text-xs text-white/60">{wallet.monthlyCredits > 0 ? `${wallet.monthlyCredits} each month · used first` : "No monthly credits"}</dd>
            </div>
          </dl>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <ButtonLink href="/pricing#credits" variant="sun" size="sm"><Coins className="size-4" /> Recharge credits</ButtonLink>
            <ButtonLink href="/pricing" variant="outline" size="sm"><Crown className="size-4" /> Upgrade membership</ButtonLink>
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-white p-6">
          <h2 className="font-display text-lg font-bold">What a download costs</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {priceList.map((p) => (
              <li key={p.label} className="flex items-center justify-between py-2.5">
                <span>{p.label}</span>
                <span className="font-bold tabular-nums">{p.cost} credit{p.cost === 1 ? "" : "s"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            When more than one applies, only the highest counts. Downloading the same design again in the same format and size within {prices.freeRedownloadHours} hours is free.
          </p>
        </section>
      </div>

      <h2 className="mb-3 mt-10 font-display text-xl font-bold">History</h2>
      {history.length === 0 ? (
        <p className="rounded-3xl border border-line bg-white p-6 text-sm text-muted">No credit activity yet.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white">
          {history.map((h) => {
            const r = REASON[h.reason] ?? { label: h.reason, icon: Coins };
            const Icon = r.icon;
            const plus = h.delta > 0;
            return (
              <li key={h.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${plus ? "bg-mint-soft text-[#0F6B4F]" : "bg-coral-soft text-[#C2392F]"}`}>
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{h.note || r.label}</p>
                  <p className="text-xs text-muted">{r.label} · {fmt(h.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className={`font-bold tabular-nums ${plus ? "text-[#0F6B4F]" : "text-[#C2392F]"}`}>{plus ? "+" : ""}{h.delta}</p>
                  <p className="text-xs text-muted tabular-nums">Balance {h.balance}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
