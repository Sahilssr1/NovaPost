import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { SettingsForms } from "@/components/dashboard/SettingsForms";
import { DeleteAccount } from "@/components/dashboard/DeleteAccount";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser("/dashboard/settings");
  const [profile, row, ent, designs, downloads, kits, uploads] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId: user.id } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { createdAt: true, credits: true, planCredits: true } }),
    getEntitlements(user.id),
    prisma.design.count({ where: { userId: user.id, deletedAt: null } }),
    prisma.download.count({ where: { userId: user.id } }),
    prisma.brandKit.count({ where: { userId: user.id } }),
    prisma.upload.count({ where: { userId: user.id } }),
  ]);
  const since = row?.createdAt ? new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(row.createdAt) : "";
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Settings</h1>
      <p className="mb-6 mt-1 text-muted">Your profile, appearance, language and security.</p>
      <SettingsForms
        user={{ name: user.name, email: user.email, locale: user.locale === "hi" ? "hi" : "en", phone: profile?.phone ?? "", company: profile?.company ?? "", jobRole: profile?.jobRole ?? "" }}
        meta={{
          planName: ent.planName,
          paid: ent.planCode !== "FREE",
          since,
          credits: (row?.credits ?? 0) + (row?.planCredits ?? 0),
          designs,
          downloads,
          kits,
        }}
      />
      <DeleteAccount staff={user.role !== "USER"} counts={{ designs, uploads, credits: (row?.credits ?? 0) + (row?.planCredits ?? 0) }} />
    </>
  );
}
