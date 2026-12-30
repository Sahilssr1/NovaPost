import { prisma } from "@/lib/db";
import { requireFullAdmin } from "@/lib/auth";
import { formatINR } from "@/lib/plans";
import { PageHead, Stat } from "@/components/admin/ui";
import { SubscriptionsAdmin } from "@/components/admin/SubscriptionsAdmin";

export const metadata = { title: "Subscriptions" };
export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  await requireFullAdmin();
  const now = new Date();
  const [payments, failed, paid, activeCount] = await Promise.all([
    prisma.payment.count(),
    prisma.payment.count({ where: { status: "FAILED" } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amountPaise: true }, _count: true }),
    prisma.subscription.count({ where: { status: "ACTIVE", currentPeriodEnd: { gt: now } } }),
  ]);
  return (
    <>
      <PageHead title="Subscriptions" sub="Paid plans and Razorpay payments. Give someone a plan from the Users page." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Active subscriptions" value={String(activeCount)} icon="Crown" tint="bg-sun-soft text-[#7A5B00]" />
        <Stat label="Total revenue" value={formatINR(paid._sum.amountPaise ?? 0)} note={`${paid._count} paid orders`} icon="IndianRupee" tint="bg-mint-soft text-[#0F6B4F]" />
        <Stat label="All payments" value={payments.toLocaleString("en-IN")} icon="Receipt" />
        <Stat label="Failed payments" value={String(failed)} icon="AlertTriangle" tint="bg-coral-soft text-[#C2392F]" />
      </div>

      <SubscriptionsAdmin />
    </>
  );
}
