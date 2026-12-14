import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, Mukta, Poppins } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import { getLocale } from "@/lib/locale";
import { Analytics } from "@/components/Analytics";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const logo = Poppins({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-logo", display: "swap" });
const hindi = Mukta({ subsets: ["devanagari", "latin"], weight: ["400", "600", "700", "800"], variable: "--font-hindi", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Kalavix — Design posts, festival wishes & business creatives", template: "%s · Kalavix" },
  description: "Indian-first design platform: ready-to-edit festival posts, business promotions, invitations, stories and reels. Add your logo and contact details in one click.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
};

export const viewport: Viewport = { themeColor: "#7955E9", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${display.variable} ${body.variable} ${hindi.variable} ${logo.variable}`}>
      <body>
        <ToastProvider>{children}</ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
