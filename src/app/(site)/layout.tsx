import { SiteHeader } from "@/components/layout/SiteHeader";
import { Footer } from "@/components/layout/Footer";
import { AppShell } from "@/components/layout/AppShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { siteSchema } from "@/lib/seo";

/** Visitors get the marketing chrome (top navbar, footer); signed-in users get the app rail. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) return <AppShell user={user}>{children}</AppShell>;
  return (
    <>
      <a href="#main" className="sr-only z-[100] rounded-xl bg-white px-4 py-3 font-bold text-brand shadow-lg focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{(await getLocale()) === "hi" ? "सीधे मुख्य हिस्से पर जाएँ" : "Skip to the main content"}</a>
      <JsonLd data={siteSchema()} />
      <SiteHeader />
      <main id="main" className="overflow-x-clip">{children}</main>
      <Footer />
    </>
  );
}
