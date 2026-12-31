import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { PartnerPage } from "@/components/referral/PartnerPage";

export const metadata: Metadata = { title: "Ambassador" };
export const dynamic = "force-dynamic";

export default async function AmbassadorPage() {
  return <PartnerPage user={await requireUser("/dashboard/refer/ambassador")} program="AMBASSADOR" />;
}
