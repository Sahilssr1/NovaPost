import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { SettingsForms } from "@/components/dashboard/SettingsForms";
import { DeleteAccount } from "@/components/dashboard/DeleteAccount";
import { formatIndia } from "@/lib/india-time";
import { accountText, dateLocale } from "@/lib/i18n-account";
import { getLocale } from "@/lib/locale";
import { hasOwnPassword } from "@/lib/password-reset";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser("/dashboard/settings");
  const locale = await getLocale();
  const t = accountText(locale);
  const [profile, row, ent, designs, downloads, kits, uploads, hasPassword] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId: user.id } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { createdAt: true, credits: true, planCredits: true } }),
    getEntitlements(user.id),
    prisma.design.count({ where: { userId: user.id, deletedAt: null } }),
    prisma.download.count({ where: { userId: user.id } }),
    prisma.brandKit.count({ where: { userId: user.id } }),
    prisma.upload.count({ where: { userId: user.id } }),
    hasOwnPassword(user.id),
  ]);
  const since = row?.createdAt ? formatIndia(row.createdAt, { month: "short", year: "numeric" }, dateLocale(locale)) : "";
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("set.title")}</h1>
      <p className="mb-6 mt-1 text-muted">{t("set.sub")}</p>
      <SettingsForms
        user={{ name: user.name, email: user.email, locale, phone: profile?.phone ?? "", company: profile?.company ?? "", jobRole: profile?.jobRole ?? "" }}
        meta={{
          planName: ent.planName,
          paid: ent.planCode !== "FREE",
          since,
          credits: (row?.credits ?? 0) + (row?.planCredits ?? 0),
          designs,
          downloads,
          kits,
        }}
        hasPassword={hasPassword}
        locale={locale}
      />
      <DeleteAccount staff={user.role !== "USER"} counts={{ designs, uploads, credits: (row?.credits ?? 0) + (row?.planCredits ?? 0) }} locale={locale} />
    </>
  );
}
