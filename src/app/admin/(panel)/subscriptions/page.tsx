import Link from "next/link";
import { prisma } from "@/lib/db";
import { adminLinks } from "@/lib/admin-host-server";
import { requireFullAdmin } from "@/lib/auth";
import { formatINR } from "@/lib/plans";
import { PageHead, Panel, Stat, StatusPill, dateIN, dateTimeIN } from "@/components/admin/ui";
import { CancelSubButton } from "@/components/admin/CancelSubButton";

export const metadata = { title: "Subscriptions" };
export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  await requireFullAdmin();
  const { href } = await adminLinks();
  const now = new Date();
  const [subscriptions, payments, paid, activeCount] = await Promise.all([
    prisma.subscription.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { plan: { select: { name: true } }, user: { select: { email: true, name: true } } } }),
    prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { plan: { select: { name: true } }, user: { select: { email: true, name: true } }, invoice: { select: { number: true } } } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amountPaise: true }, _count: true }),
    prisma.subscription.count({ where: { status: "ACTIVE", currentPeriodEnd: { gt: now } } }),
  ]);
  const failed = payments.filter((p) => p.status === "FAILED").length;
  return (
    <>
      <PageHead title="Subscriptions" sub="Paid plans and Razorpay payments. Give someone a plan from the Users page." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Active subscriptions" value={String(activeCount)} icon="Crown" tint="bg-sun-soft text-[#7A5B00]" />
        <Stat label="Total revenue" value={formatINR(paid._sum.amountPaise ?? 0)} note={`${paid._count} paid orders`} icon="IndianRupee" tint="bg-mint-soft text-[#0F6B4F]" />
        <Stat label="Payments (latest 100)" value={String(payments.length)} icon="Receipt" />
        <Stat label="Failed payments" value={String(failed)} icon="AlertTriangle" tint="bg-coral-soft text-[#C2392F]" />
      </div>

      <Panel title="Subscriptions" className="mt-4 overflow-hidden !px-0 !pb-0 [&>div:first-child]:px-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-y border-line bg-paper/60 text-left text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Started</th>
                <th className="px-5 py-3">Ends</th>
                <th className="px-5 py-3 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {subscriptions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted">
                    No subscriptions yet.
                  </td>
                </tr>
              )}
              {subscriptions.map((s) => {
                const live = s.status === "ACTIVE" && s.currentPeriodEnd > now;
                return (
                  <tr key={s.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold">{s.user.name}</p>
                      <p className="text-xs text-muted">{s.user.email}</p>
                    </td>
                    <td className="px-5 py-3 font-semibold">
                      {s.plan.name} <span className="text-xs font-normal text-muted">· {s.interval.toLowerCase()}</span>
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill status={s.status === "ACTIVE" && !live ? "EXPIRED" : s.status} />
                    </td>
                    <td className="px-5 py-3 text-muted">{dateIN(s.currentPeriodStart)}</td>
                    <td className="px-5 py-3 text-muted">{dateIN(s.currentPeriodEnd)}</td>
                    <td className="px-5 py-3 text-right">{live && <CancelSubButton id={s.id} label={`${s.user.name}'s ${s.plan.name}`} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Payments" className="mt-4 overflow-hidden !px-0 !pb-0 [&>div:first-child]:px-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-y border-line bg-paper/60 text-left text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">When</th>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Razorpay ID</th>
                <th className="px-5 py-3">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted">
                    No payments yet. They appear here once Razorpay keys are added and someone buys a plan.
                  </td>
                </tr>
              )}
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 text-muted">{dateTimeIN(p.createdAt)}</td>
                  <td className="px-5 py-3">{p.user.email}</td>
                  <td className="px-5 py-3">
                    {p.plan ? p.plan.name : `${p.credits} credits`} <span className="text-xs text-muted">· {p.plan ? p.interval.toLowerCase() : "recharge"}</span>
                  </td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(p.amountPaise)}</td>
                  <td className="px-5 py-3">
                    <StatusPill status={p.status} />
                    {p.failureReason && <p className="mt-0.5 text-xs text-muted">{p.failureReason}</p>}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{p.razorpayPaymentId ?? p.razorpayOrderId}</td>
                  <td className="px-5 py-3">{p.invoice && <Link href={href(`/admin/invoice/${p.id}`)} className="whitespace-nowrap font-semibold text-brand hover:underline">{p.invoice.number}</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
