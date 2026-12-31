import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, Mukta, Poppins } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { ConfirmProvider } from "@/components/ui/Confirm";
import { getLocale } from "@/lib/locale";
import { Analytics } from "@/components/Analytics";
import { RefBeacon } from "@/components/referral/RefBeacon";
import { ThemeWatcher } from "@/components/ThemeWatcher";
import { THEME_SCRIPT } from "@/lib/theme";
import { verificationCode } from "@/lib/seo";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
// Only the two main fonts are preloaded. The logo and Hindi fonts load when text needs them, so they
// don't hold up the first paint (12 preloaded files used to delay it by over a second).
const logo = Poppins({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-logo", display: "swap", preload: false });
const hindi = Mukta({ subsets: ["devanagari"], weight: ["400", "600", "700", "800"], variable: "--font-hindi", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "Kalavix — Design posts, festival wishes & business creatives", template: "%s · Kalavix" },
  description: "Indian-first design platform: ready-to-edit festival posts, business promotions, invitations, stories and reels. Add your logo and contact details in one click.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  applicationName: "Kalavix",
  // link previews (WhatsApp, Facebook, X): the picture comes from app/opengraph-image.tsx
  openGraph: { type: "website", siteName: "Kalavix", locale: "en_IN", title: "Kalavix — Design posts, festival wishes & business creatives", description: "Festival posts, shop offers and invites in minutes. Add your logo and number in one click. Hindi & English." },
  twitter: { card: "summary_large_image" },
  // proves to Google Search Console and Bing Webmaster Tools that the site is ours (.env)
  verification: { google: verificationCode("GOOGLE_SITE_VERIFICATION"), other: verificationCode("BING_SITE_VERIFICATION") ? { "msvalidate.01": verificationCode("BING_SITE_VERIFICATION")! } : undefined },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#7955E9" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0B14" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${display.variable} ${body.variable} ${hindi.variable} ${logo.variable}`} data-cookie-domain={process.env.COOKIE_DOMAIN?.trim() || undefined} suppressHydrationWarning>
      <head>
        {/* sets light/dark before the first paint (no flash) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ToastProvider>
        <Analytics />
        <ThemeWatcher />
        <RefBeacon />
      </body>
    </html>
  );
}
