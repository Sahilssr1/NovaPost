import { FEATURES } from "@/lib/features";
import Link from "next/link";
import { Logo } from "./Logo";
import { analyticsId } from "@/components/Analytics";
import { CookieSettingsLink } from "@/components/CookieConsent";

const cols = [
  { title: "Create", links: [["Instagram posts", "/templates?format=instagram-post"], ["Stories & status", "/templates?format=instagram-story"], ["Business posters", "/templates?format=business-poster"], ["Invitations", "/templates?category=invitation"], ["Visiting cards", "/templates?category=visiting-card"], ["Video & reels", "/templates?kind=VIDEO"]] },
  { title: "Discover", links: [["Festival calendar", "/festivals"], ["Business categories", "/business"], ["Essentials templates", "/templates?tier=ESSENTIALS"], ["New arrivals", "/templates?sort=newest"], ["Hindi templates", "/templates?lang=hi"]] },
  { title: "Product", links: [...(FEATURES.aiDesign ? [["AI Design", "/ai"]] : []), ["Pricing", "/pricing"], ["Become a creator", "/creators"], ["Brand kit", "/dashboard/brand"], ["My designs", "/dashboard"], ["About Kalavix", "/about"], ["Help & FAQ", "/help"], ["Contact us", "/contact"]] },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-night text-white">
      <div className="absolute -right-24 -top-24 size-80 rounded-full bg-brand/40 blur-3xl" aria-hidden />
      <div className="absolute -bottom-32 left-10 size-80 rounded-full bg-coral/25 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo dark />
            <p className="mt-4 max-w-sm text-white/70">Design festival wishes, business promotions and everyday marketing in minutes — in English and हिन्दी.</p>
            <p className="mt-6 font-display text-3xl font-bold leading-tight">
              Har din, <span className="text-sun">har tyohaar,</span>
              <br /> <span className="text-coral">har business</span> ke liye.
            </p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-white/50">{c.title}</h3>
              <ul className="space-y-2.5">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="text-white/80 transition hover:text-sun">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm text-white/50 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Kalavix. All templates are original Kalavix designs unless credited.</p>
          <p className="flex flex-wrap items-center gap-x-5">
            <Link href="/privacy" className="inline-flex min-h-10 items-center hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="inline-flex min-h-10 items-center hover:text-white">Terms of Service</Link>
            <Link href="/refund-policy" className="inline-flex min-h-10 items-center hover:text-white">Refunds & Cancellation</Link>
            <Link href="/contact" className="inline-flex min-h-10 items-center hover:text-white">Contact us</Link>
            {analyticsId() && <CookieSettingsLink className="inline-flex min-h-10 items-center hover:text-white" />}
            <span className="py-2">Photos via Openverse & Wikimedia Commons are credited with their licences.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
