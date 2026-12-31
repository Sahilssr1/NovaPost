import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { PartnerPage } from "@/components/referral/PartnerPage";

export const metadata: Metadata = { title: "Affiliate" };
export const dynamic = "force-dynamic";

export default async function AffiliatePage() {
  return <PartnerPage user={await requireUser("/dashboard/refer/affiliate")} program="AFFILIATE" />;
}
