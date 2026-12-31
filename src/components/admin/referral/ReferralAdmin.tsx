"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/client";
import { Overview } from "./Overview";
import { AuditView, CommissionsView, PeopleView, ReferralsView, ReversalsView } from "./Lists";
import { PartnersView } from "./Partners";
import { WithdrawalsView } from "./Withdrawals";
import { ReferralSettings } from "./Settings";

type Todo = { flagged: number; affiliates: number; ambassadors: number; withdrawals: number };
const TABS = [
  ["overview", "Overview"], ["affiliates", "Affiliates"], ["ambassadors", "Ambassadors"], ["withdrawals", "Withdrawals"], ["review", "Fraud check"],
  ["people", "People & links"], ["referrals", "Who invited whom"], ["commissions", "Commission"], ["refunds", "Refunds"], ["log", "Log"], ["settings", "Settings"],
] as const;
export type AdminTab = (typeof TABS)[number][0];

export function ReferralAdmin({ todo }: { todo: Todo }) {
  const sp = useSearchParams(), router = useRouter(), path = usePathname();
  const tab = TABS.find(([id]) => id === sp.get("tab"))?.[0] ?? "overview";
  const q = sp.get("q") ?? "";
  const go = (id: AdminTab) => router.push(id === "overview" ? path : `${path}?tab=${id}`, { scroll: false });
  const count: Partial<Record<AdminTab, number>> = { affiliates: todo.affiliates, ambassadors: todo.ambassadors, withdrawals: todo.withdrawals, review: todo.flagged };
  return (
    <>
      <div role="tablist" aria-label="Referral & Affiliate Management" className="-mx-4 mb-5 flex gap-1 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => go(id)} className={cn("flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-semibold transition", tab === id ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:text-ink")}>
            {label}
            {!!count[id] && <span className={cn("rounded-full px-1.5 text-xs font-bold", tab === id ? "bg-white/25" : "bg-coral text-white")}>{count[id]}</span>}
          </button>
        ))}
      </div>
      <div key={`${tab}|${q}`}>
        {tab === "overview" && <Overview go={go} />}
        {tab === "affiliates" && <PartnersView program="AFFILIATE" q={q} />}
        {tab === "ambassadors" && <PartnersView program="AMBASSADOR" q={q} />}
        {tab === "withdrawals" && <WithdrawalsView />}
        {tab === "review" && <ReferralsView review="FLAGGED" />}
        {tab === "people" && <PeopleView />}
        {tab === "referrals" && <ReferralsView review="" />}
        {tab === "commissions" && <CommissionsView />}
        {tab === "refunds" && <ReversalsView />}
        {tab === "log" && <AuditView />}
        {tab === "settings" && <ReferralSettings />}
      </div>
    </>
  );
}
