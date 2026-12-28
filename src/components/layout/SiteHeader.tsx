import { getCurrentUser, isStaff } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { NavBar } from "./NavBar";
import { searchHint } from "@/lib/seasonal";
import { landingDesign } from "@/lib/landing";

export async function SiteHeader() {
  const [user, { locale, t }] = await Promise.all([getCurrentUser(), getT()]);
  const labels = {
    templates: t("nav.templates"), festivals: t("nav.festivals"), business: t("nav.business"), video: t("nav.video"), ai: t("nav.ai"), pricing: t("nav.pricing"),
    login: t("nav.login"), signup: t("nav.signup"), start: t("nav.start"), dashboard: t("nav.dashboard"), admin: t("nav.admin"), search: await searchHint(t("hero.search"), locale),
  };
  return <NavBar user={user ? { name: user.name, staff: isStaff(user) } : null} locale={locale} labels={labels} heroDark={landingDesign() === "classic"} />;
}
