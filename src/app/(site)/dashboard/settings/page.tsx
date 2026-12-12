import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { SettingsForms } from "@/components/dashboard/SettingsForms";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser("/dashboard/settings");
  const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Settings</h1>
      <p className="mb-6 mt-1 text-muted">Your profile, language and password.</p>
      <SettingsForms
        user={{ name: user.name, email: user.email, locale: user.locale === "hi" ? "hi" : "en", phone: profile?.phone ?? "", company: profile?.company ?? "", jobRole: profile?.jobRole ?? "" }}
      />
    </>
  );
}
