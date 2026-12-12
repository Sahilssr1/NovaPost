import { SiteHeader } from "@/components/layout/SiteHeader";
import { Footer } from "@/components/layout/Footer";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { AppShell } from "@/components/layout/AppShell";
import { getCurrentUser } from "@/lib/auth";

/** Visitors get the marketing chrome (top navbar, footer, smooth scroll); signed-in users get the app rail. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) return <AppShell user={user}>{children}</AppShell>;
  return (
    <>
      <SmoothScroll />
      <SiteHeader />
      <main id="main" className="overflow-x-clip">{children}</main>
      <Footer />
    </>
  );
}
