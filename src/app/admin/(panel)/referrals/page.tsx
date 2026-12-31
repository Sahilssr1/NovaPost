import { Suspense } from "react";
import { requireFullAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { ReferralAdmin } from "@/components/admin/referral/ReferralAdmin";
import { adminTodo } from "@/lib/referral/stats";

export const metadata = { title: "Referral & Affiliate Management" };
export const dynamic = "force-dynamic";

export default async function ReferralsAdminPage() {
  await requireFullAdmin();
  return (
    <>
      <PageHead title="Referral & Affiliate Management" sub="Refer & Earn, affiliate partners and ambassadors: people, money, fraud checks and settings." />
      <Suspense><ReferralAdmin todo={await adminTodo()} /></Suspense>
    </>
  );
}
