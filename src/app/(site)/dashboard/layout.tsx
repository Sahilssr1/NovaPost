import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { DashNav } from "@/components/dashboard/DashNav";

/** Every /dashboard page: signed-in only, with a scrollable section tab bar. */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/dashboard");
  const { t } = await getT();
  const tabs = [
    { href: "/dashboard", label: t("dash.designs"), icon: "FolderOpen" },
    { href: "/dashboard/favorites", label: t("dash.favorites"), icon: "Heart" },
    { href: "/dashboard/brand", label: t("dash.brand"), icon: "BadgeCheck" },
    { href: "/dashboard/uploads", label: t("dash.uploads"), icon: "Upload" },
    { href: "/dashboard/downloads", label: t("dash.downloads"), icon: "Download" },
    { href: "/dashboard/credits", label: t("dash.credits"), icon: "Coins" },
    { href: "/dashboard/refer", label: t("dash.refer"), icon: "Gift" },
    { href: "/dashboard/subscription", label: t("dash.subscription"), icon: "Crown" },
    { href: "/dashboard/creator", label: t("dash.creator"), icon: "Palette" },
    { href: "/dashboard/settings", label: t("dash.settings"), icon: "Settings" },
  ];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
      <DashNav tabs={tabs} />
      <div className="pt-6 sm:pt-8">{children}</div>
    </div>
  );
}
