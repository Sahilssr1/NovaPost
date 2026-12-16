import { requireFullAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { CreatorPayouts } from "@/components/admin/CreatorPayouts";

export const metadata = { title: "Creator payouts" };

export default async function CreatorPayoutsPage() {
  await requireFullAdmin();
  return (
    <>
      <PageHead title="Creator payouts" sub="Once a month: pay each creator by UPI from your bank app, then record it here." />
      <CreatorPayouts />
    </>
  );
}
