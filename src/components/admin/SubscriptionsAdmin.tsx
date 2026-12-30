"use client";
import Link from "next/link";
import { useState } from "react";
import { formatINR } from "@/lib/client";
import { Select } from "@/components/ui/Field";
import { Pager, ScrollBox, SearchBox, STICKY_HEAD, useServerList } from "@/components/ui/Paged";
import { CancelSubButton } from "./CancelSubButton";
import { RefundButton } from "./RefundButton";
import { StatusPill, dateIN, dateTimeIN } from "./ui";
import { useAdminHref } from "./useAdminHref";

type Who = { email: string; name: string };
type Sub = { id: string; status: string; interval: string; currentPeriodStart: string; currentPeriodEnd: string; plan: { name: string }; user: Who };
type Pay = { id: string; createdAt: string; credits: number; interval: string; amountPaise: number; status: string; failureReason: string | null; razorpayPaymentId: string | null; razorpayOrderId: string; plan: { name: string } | null; user: Who; invoice: { number: string } | null };

const URL = "/api/admin/subscriptions/list";

/** Title, search, status filter, table that scrolls in its box, page buttons. */
function ListPanel<T>({ list, title, search, statuses, heads, minWidth, row, empty }: {
  list: "subscriptions" | "payments"; title: string; search: string; statuses: [string, string][]; heads: string[]; minWidth: number; row: (item: T, reload: () => void) => React.ReactNode; empty: string;
}) {
  const [status, setStatus] = useState("");
  const s = useServerList<T>(URL, { list, status });
  return (
    <section className="mt-4 min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
        <h2 className="mr-auto w-full font-display text-base font-bold sm:w-auto">{title}</h2>
        <SearchBox value={s.q} onChange={s.setQ} label={search} className="sm:w-80" />
        <Select aria-label={`Filter ${title.toLowerCase()} by status`} value={status} onChange={(e) => { setStatus(e.target.value); s.first(); }} className="!w-auto">
          <option value="">All</option>
          {statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>
      <ScrollBox label={title} resetKey={s.resetKey} className="border-t border-line">
        <table className="w-full text-sm [&_td]:px-3.5 [&_td:first-child]:pl-5 [&_th]:px-3.5 [&_th:first-child]:pl-5" style={{ minWidth }}>
          <thead className={STICKY_HEAD}>
            <tr>{heads.map((h, i) => <th key={i} className={`px-5 py-3 ${h === "Amount" ? "text-right" : ""}`}>{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!s.items && Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={heads.length} className="px-5 py-4"><div className="h-4 w-2/3 animate-pulse rounded bg-ink/5" /></td></tr>)}
            {s.items?.length === 0 && <tr><td colSpan={heads.length} className="px-5 py-10 text-center text-muted">{s.query || status ? "Nothing found. Try another search or choose “All”." : empty}</td></tr>}
            {s.items?.map((i) => row(i, s.load))}
          </tbody>
        </table>
      </ScrollBox>
      <Pager {...s.pager} className="border-t border-line p-3 sm:px-5" />
    </section>
  );
}

const Person = ({ user }: { user: Who }) => (
  <td className="px-5 py-3">
    <p className="font-semibold">{user.name}</p>
    <p className="text-xs text-muted">{user.email}</p>
  </td>
);

export function SubscriptionsAdmin() {
  const href = useAdminHref();
  return (
    <>
      <ListPanel<Sub>
        list="subscriptions" title="Subscriptions" search="Search name, email or plan" empty="No subscriptions yet." minWidth={720}
        statuses={[["ACTIVE", "Active"], ["EXPIRED", "Expired"], ["CANCELLED", "Cancelled"]]}
        heads={["User", "Plan", "Status", "Started", "Ends", ""]}
        row={(s, reload) => {
          const live = s.status === "ACTIVE" && new Date(s.currentPeriodEnd) > new Date();
          return (
            <tr key={s.id}>
              <Person user={s.user} />
              <td className="px-5 py-3 font-semibold">{s.plan.name} <span className="text-xs font-normal text-muted">· {s.interval.toLowerCase()}</span></td>
              <td className="px-5 py-3"><StatusPill status={s.status === "ACTIVE" && !live ? "EXPIRED" : s.status} /></td>
              <td className="whitespace-nowrap px-5 py-3 text-muted">{dateIN(s.currentPeriodStart)}</td>
              <td className="whitespace-nowrap px-5 py-3 text-muted">{dateIN(s.currentPeriodEnd)}</td>
              <td className="px-5 py-3 text-right">{live && <CancelSubButton id={s.id} label={`${s.user.name}'s ${s.plan.name}`} onDone={reload} />}</td>
            </tr>
          );
        }}
      />
      <ListPanel<Pay>
        list="payments" title="Payments" search="Search name, email, ID or invoice" empty="No payments yet. They appear here when someone buys a plan or credits." minWidth={960}
        statuses={[["PAID", "Paid"], ["CREATED", "Created (not paid)"], ["REFUNDED", "Refunded"], ["FAILED", "Failed"]]}
        heads={["When", "User", "Plan", "Amount", "Status", "Razorpay ID", "Invoice", ""]}
        row={(p, reload) => (
          <tr key={p.id}>
            <td className="whitespace-nowrap px-5 py-3 text-muted">{dateTimeIN(p.createdAt)}</td>
            <Person user={p.user} />
            <td className="whitespace-nowrap px-5 py-3">{p.plan ? p.plan.name : `${p.credits} credits`} <span className="text-xs text-muted">· {p.plan ? p.interval.toLowerCase() : "recharge"}</span></td>
            <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(p.amountPaise)}</td>
            <td className="px-5 py-3">
              <StatusPill status={p.status} />
              {p.failureReason && <p className="mt-0.5 text-xs text-muted">{p.failureReason}</p>}
            </td>
            <td className="px-5 py-3 font-mono text-xs text-muted">{p.razorpayPaymentId ?? p.razorpayOrderId}</td>
            <td className="px-5 py-3">{p.invoice && <Link href={href(`/admin/invoice/${p.id}`)} className="whitespace-nowrap font-semibold text-brand hover:underline">{p.invoice.number}</Link>}</td>
            <td className="px-5 py-3 text-right">{p.status === "PAID" && p.razorpayPaymentId && <RefundButton id={p.id} onDone={reload} />}</td>
          </tr>
        )}
      />
    </>
  );
}
