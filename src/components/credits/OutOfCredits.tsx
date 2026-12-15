import Link from "next/link";
import { Coins, Crown, ShieldCheck, Wallet } from "lucide-react";

/** Shown when a download needs more credits than the user has ("Keep creating!"). */
export function OutOfCredits({ need, have }: { need: number; have: number }) {
  return (
    <div className="text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Wallet className="size-7" />
      </div>
      <h3 className="mt-3 font-display text-xl font-bold">Keep creating!</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
        {have === 0 ? "You've used all your credits." : `This download needs ${need} credits and you have ${have}.`} Recharge or upgrade your membership to keep downloading.
      </p>
      <div className="mt-4 grid gap-2 text-left">
        <Link href="/pricing#credits" className="flex items-center gap-3 rounded-2xl p-4 ring-1 ring-line transition hover:ring-brand">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sun-soft text-[#8A5A00]"><Coins className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Recharge credits</span>
            <span className="block text-xs text-muted">Pay as you go. No subscription needed.</span>
          </span>
          <span className="shrink-0 text-sm font-bold">from ₹19</span>
        </Link>
        <Link href="/pricing" className="flex items-center gap-3 rounded-2xl bg-brand p-4 text-white transition hover:bg-brand-deep">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15"><Crown className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Upgrade membership</span>
            <span className="block text-xs text-white/75">Monthly credits, premium templates and more.</span>
          </span>
        </Link>
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted"><ShieldCheck className="size-3.5" /> Your saved designs stay safe.</p>
    </div>
  );
}

/** Small "◎ 18 credits" pill. */
export function CreditPill({ total, className = "" }: { total: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-sun-soft px-2.5 py-1 text-xs font-bold text-[#8A5A00] ring-1 ring-sun/60 ${className}`}>
      <Coins className="size-3.5" /> {total} credit{total === 1 ? "" : "s"}
    </span>
  );
}
