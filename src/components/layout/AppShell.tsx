import { prisma } from "@/lib/db";
import { indiaDaysUntil, indiaToday } from "@/lib/india-time";
import { isStaff, type CurrentUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { getEntitlements } from "@/lib/plans";
import { getWallet } from "@/lib/credits";
import { AppRail, type RailNotice } from "./AppRail";

const DAY = 24 * 60 * 60 * 1000;
const PLAN_NOTICE_DAYS = 5;

/** Signed-in chrome: icon rail (desktop) / bottom bar (phone) around the page. */
export async function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const { locale, t } = await getT();
  const today = indiaToday();
  const [ent, wallet, festivals] = await Promise.all([
    getEntitlements(user.id),
    getWallet(user.id),
    prisma.festival.findMany({ where: { active: true, date: { gte: today, lte: new Date(today.getTime() + 21 * DAY) } }, orderBy: { date: "asc" }, take: 5 }),
  ]);
  const notices: RailNotice[] = festivals.map((f) => {
    const days = indiaDaysUntil(f.date);
    const name = locale === "hi" && f.nameHi ? f.nameHi : f.name;
    return {
      id: f.id,
      title: days === 0 ? `${name} is today` : `${name} in ${days} day${days === 1 ? "" : "s"}`,
      body: `${f.isTentative ? "Date may shift · " : ""}Create your ${name} post now`,
      href: `/templates?festival=${f.slug}`,
      date: f.date.toISOString(),
    };
  });
  // plan ending soon (plans don't renew on their own): first in the bell
  if (ent.periodEnd && ent.planCode !== "FREE") {
    const left = Math.ceil((new Date(ent.periodEnd).getTime() - Date.now()) / DAY);
    if (left <= PLAN_NOTICE_DAYS)
      notices.unshift({
        id: "plan-ending",
        title: left <= 1 ? `Your ${ent.planName} plan ends today` : `Your ${ent.planName} plan ends in ${left} days`,
        body: "Renew to keep your monthly credits and templates",
        href: "/dashboard/subscription",
        date: new Date(ent.periodEnd).toISOString(),
      });
  }
  const labels = {
    create: t("rail.create"), home: t("rail.home"), projects: t("rail.projects"), templates: t("nav.templates"), brand: t("rail.brand"), more: t("rail.more"),
    festivals: t("nav.festivals"), business: t("nav.business"), video: t("nav.video"), ai: t("nav.ai"), pricing: t("nav.pricing"),
    uploads: t("dash.uploads"), downloads: t("dash.downloads"), favorites: t("dash.favorites"), settings: t("dash.settings"), admin: t("nav.admin"),
    logout: t("rail.logout"), refer: t("dash.refer"), notifications: t("rail.notifications"),
  };
  return (
    <>
      <AppRail user={{ name: user.name, email: user.email, staff: isStaff(user), plan: ent.planName, credits: wallet.total }} labels={labels} notices={notices} locale={locale} />
      <main id="main" className="min-h-dvh overflow-x-clip pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0 md:pl-[76px]">{children}</main>
    </>
  );
}
