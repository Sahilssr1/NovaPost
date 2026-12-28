import Link from "next/link";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { FEATURES } from "@/lib/features";
import { getLocale } from "@/lib/locale";
import { businessInfo, socialLinks, whatsappLink } from "@/lib/business";
import { analyticsId } from "@/components/Analytics";
import { CookieSettingsLink } from "@/components/CookieConsent";
import { Logo } from "./Logo";

/** [English, Hindi, link] */
const cols: { title: [string, string]; links: [string, string, string][] }[] = [
  { title: ["Create", "बनाएँ"], links: [["Instagram posts", "Instagram पोस्ट", "/templates?format=instagram-post"], ["Stories & status", "स्टोरी और स्टेटस", "/templates?format=instagram-story"], ["Business posters", "बिज़नेस पोस्टर", "/templates?format=business-poster"], ["Invitations", "निमंत्रण", "/templates?category=invitation"], ["Visiting cards", "विज़िटिंग कार्ड", "/templates?category=visiting-card"], ["Video & reels", "वीडियो और रील", "/templates?kind=VIDEO"]] },
  { title: ["Discover", "खोजें"], links: [["Festival calendar", "त्योहार कैलेंडर", "/festivals"], ["Business categories", "बिज़नेस कैटेगरी", "/business"], ["Essentials templates", "एसेंशियल टेम्पलेट", "/templates?tier=ESSENTIALS"], ["New arrivals", "नए टेम्पलेट", "/templates?sort=newest"], ["Hindi templates", "हिन्दी टेम्पलेट", "/templates?lang=hi"]] },
  { title: ["Product", "प्रोडक्ट"], links: [...(FEATURES.aiDesign ? [["AI Design", "AI डिज़ाइन", "/ai"] as [string, string, string]] : []), ["Pricing", "प्राइसिंग", "/pricing"], ["Become a creator", "क्रिएटर बनें", "/creators"], ["Brand kit", "ब्रांड किट", "/dashboard/brand"], ["My designs", "मेरे डिज़ाइन", "/dashboard"], ["About Kalavix", "Kalavix के बारे में", "/about"], ["Help & FAQ", "मदद और सवाल-जवाब", "/help"], ["Contact us", "संपर्क करें", "/contact"]] },
];

export async function Footer() {
  const hi = (await getLocale()) === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  const biz = businessInfo();
  const wa = whatsappLink();
  const social = socialLinks();
  const legal = "inline-flex min-h-10 items-center hover:text-white";
  const contact = "inline-flex min-h-9 items-center gap-2.5 text-white/80 transition hover:text-sun";
  return (
    <footer className="relative mt-24 overflow-hidden bg-night text-white">
      <div className="absolute -right-24 -top-24 size-80 rounded-full bg-brand/40 blur-3xl" aria-hidden />
      <div className="absolute -bottom-32 left-10 size-80 rounded-full bg-coral/25 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo dark />
            <p className="mt-4 max-w-sm text-white/70">{L("Design festival wishes, business promotions and everyday marketing in minutes — in English and हिन्दी.", "त्योहार की शुभकामनाएँ, बिज़नेस ऑफ़र और रोज़ की मार्केटिंग मिनटों में बनाएँ — हिन्दी और English में।")}</p>
            <p className="mt-6 font-display text-3xl font-bold leading-tight">
              Har din, <span className="text-sun">har tyohaar,</span>
              <br /> <span className="text-coral">har business</span> ke liye.
            </p>
            <div className="mt-6 flex flex-col items-start text-sm font-semibold">
              {biz.email && <a href={`mailto:${biz.email}`} className={contact}><Mail className="size-4" /> {biz.email}</a>}
              {biz.phone && <a href={`tel:${biz.phone.replace(/[^\d+]/g, "")}`} className={contact}><Phone className="size-4" /> {biz.phone}</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={contact}><MessageCircle className="size-4" /> {L("Chat on WhatsApp", "WhatsApp पर बात करें")}</a>}
            </div>
            {social.length > 0 && (
              <p className="mt-3 flex flex-wrap gap-x-5 text-sm font-semibold">
                {social.map((s) => <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center text-white/80 hover:text-sun">{s.name}</a>)}
              </p>
            )}
          </div>
          {cols.map((c) => (
            <div key={c.title[0]}>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-white/50">{L(...c.title)}</h3>
              <ul className="space-y-2.5">
                {c.links.map(([en, h, href]) => (
                  <li key={href}><Link href={href} className="text-white/80 transition hover:text-sun">{L(en, h)}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm text-white/50 sm:flex-row sm:justify-between">
          <p>{`© ${new Date().getFullYear()} Kalavix. ${L("All templates are original Kalavix designs unless credited.", "सभी टेम्पलेट Kalavix के अपने डिज़ाइन हैं, जब तक किसी और का नाम न दिया हो।")}`}</p>
          <p className="flex flex-wrap items-center gap-x-5">
            <Link href="/privacy" className={legal}>{L("Privacy Policy", "प्राइवेसी पॉलिसी")}</Link>
            <Link href="/terms" className={legal}>{L("Terms of Service", "सेवा की शर्तें")}</Link>
            <Link href="/refund-policy" className={legal}>{L("Refunds & Cancellation", "रिफ़ंड और कैंसिलेशन")}</Link>
            <Link href="/contact" className={legal}>{L("Contact us", "संपर्क करें")}</Link>
            {analyticsId() && <CookieSettingsLink className={legal} />}
          </p>
        </div>
      </div>
    </footer>
  );
}
