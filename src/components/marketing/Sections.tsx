import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { FORMATS } from "@/lib/design/formats";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { TemplateGrid, type CardTemplate } from "@/components/templates/TemplateCard";
import { thumbSrc } from "@/lib/thumbs";
import { formatIndia, indiaDaysUntil } from "@/lib/india-time";
import { Reveal } from "./Reveal";

export function SectionHead({ eyebrow, title, sub, href, linkLabel }: { eyebrow?: string; title: string; sub?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-coral">{eyebrow}</p>}
        <h2 className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-[42px]">{title}</h2>
        {sub && <p className="mt-3 text-lg text-muted">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-bold text-ink hover:border-ink">
          {linkLabel ?? "View all"} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export const QUICK_FORMATS = ["instagram-post", "instagram-story", "facebook-post", "whatsapp-status", "youtube-thumbnail", "business-poster", "festival-greeting", "flyer", "visiting-card", "banner", "invitation", "presentation"];

type Preview = { id: string; thumbnailUrl: string | null; updatedAt: Date };

/** Preview size relative to the card, at the format's real aspect ratio, so it never spills off the card. */
function fit(ratio: number): React.CSSProperties {
  if (ratio < 1) return { height: "74%", aspectRatio: ratio };
  return { width: ratio >= 1.6 ? "70%" : "56%", aspectRatio: ratio };
}

export function QuickCreate({ locale, previews }: { locale: "en" | "hi"; previews: Record<string, Preview[]> }) {
  const items = QUICK_FORMATS.map((k) => FORMATS.find((f) => f.key === k)!);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((f, i) => {
        const [front, back] = previews[f.key] ?? [];
        const box = fit(f.width / f.height);
        const wide = f.width / f.height >= 1.6;
        return (
          <Reveal key={f.key} delay={i * 0.03}>
            <Link href={`/create?format=${f.key}`} prefetch={false} className="group flex h-full flex-col overflow-hidden rounded-3xl ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-card" style={{ background: f.tint }}>
              <div className="relative grid h-40 place-items-center overflow-hidden">
                {back && (
                  <img decoding="async"
                    src={thumbSrc(back)} alt="" loading="lazy"
                    className={`absolute rounded-md object-cover shadow-md ring-1 ring-black/5 transition duration-300 ${wide ? "[transform:translate(10%,-22%)_rotate(5deg)] group-hover:[transform:translate(14%,-30%)_rotate(7deg)]" : "[transform:translate(14%,-4%)_rotate(7deg)] group-hover:[transform:translate(22%,-6%)_rotate(10deg)]"}`}
                    style={box}
                  />
                )}
                {front ? (
                  <img decoding="async"
                    src={thumbSrc(front)} alt="" loading="lazy"
                    className={`relative rounded-md object-cover shadow-lg ring-1 ring-black/5 transition duration-300 ${wide ? "[transform:translate(-4%,10%)_rotate(-2deg)] group-hover:[transform:translate(-6%,12%)_rotate(-3deg)_scale(1.04)]" : "[transform:translate(-6%,2%)_rotate(-3deg)] group-hover:[transform:translate(-10%,0)_rotate(-5deg)_scale(1.04)]"}`}
                    style={box}
                  />
                ) : (
                  <div className="grid place-items-center rounded-md border-2 border-dashed border-ink/25 bg-white/60 text-ink/60" style={box}>
                    <DynamicIcon name={f.icon} className="size-6" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 items-start justify-between gap-2 bg-white/85 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-bold leading-tight">{locale === "hi" ? f.nameHi : f.name}</p>
                  <p className="text-xs font-medium text-ink/60">{f.width} × {f.height}</p>
                </div>
                <ArrowRight className="mt-0.5 hidden size-4 shrink-0 text-ink/40 xl:block transition group-hover:translate-x-0.5 group-hover:text-ink" />
              </div>
            </Link>
          </Reveal>
        );
      })}
    </div>
  );
}

export function TemplateRow({ items, labels }: { items: CardTemplate[]; labels: { use: string; free: string; premium: string } }) {
  const full = (cols: number) => (items.length > cols ? items.length - (items.length % cols) : items.length);
  return (
    <TemplateGrid
      items={items}
      labels={labels}
      className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
      // only full rows: a single card alone in the last row looks like a mistake
      itemClass={items.map((_, i) => [i >= full(2) && "max-sm:hidden", i >= full(3) && "sm:max-lg:hidden", i >= full(5) && "lg:hidden"].filter(Boolean).join(" "))}
    />
  );
}

const TYPE_STYLE: Record<string, string> = {
  HINDU: "bg-[#FFE7D1] text-[#9A3B00]", MUSLIM: "bg-[#D9F2E6] text-[#0B4F3C]", SIKH: "bg-[#FFE9C7] text-[#7A4A00]", CHRISTIAN: "bg-[#FFE0E3] text-[#8E0F2A]",
  JAIN: "bg-[#FFF3C4] text-[#6B5200]", BUDDHIST: "bg-[#FFF3C4] text-[#6B5200]", NATIONAL: "bg-[#E2E8FF] text-[#0B1F5C]", INTERNATIONAL: "bg-brand-soft text-brand",
  REGIONAL: "bg-mint-soft text-[#0F6B4F]", ANNIVERSARY: "bg-[#EDE3FF] text-[#4B1F8C]", AWARENESS: "bg-[#E3F2FF] text-[#0A4F8C]",
};
const TYPE_HI: Record<string, string> = { HINDU: "हिंदू", MUSLIM: "मुस्लिम", SIKH: "सिख", CHRISTIAN: "ईसाई", JAIN: "जैन", BUDDHIST: "बौद्ध", NATIONAL: "राष्ट्रीय", INTERNATIONAL: "अंतरराष्ट्रीय", REGIONAL: "क्षेत्रीय", ANNIVERSARY: "जयंती", AWARENESS: "जागरूकता" };
export const typeLabel = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

export type FestivalWithTemplates = {
  id: string; slug: string; name: string; nameHi: string | null; type: string; date: Date; isTentative: boolean; region: string | null; color: string | null;
  templates: { id: string; title: string; width: number; height: number; thumbnailUrl: string | null; updatedAt: Date }[];
};

/** /festivals/diwali for "diwali-2027" (same as festivalPath in lib/topics.ts, which is server-only) */
const festivalHref = (slug: string) => `/festivals/${slug.replace(/-\d{4}$/, "")}`;

export function FestivalCard({ f, locale }: { f: FestivalWithTemplates; locale: "en" | "hi" }) {
  const days = indiaDaysUntil(f.date);
  const hi = locale === "hi";
  const when = days === 0 ? (hi ? "आज" : "Today") : days === 1 ? (hi ? "कल" : "Tomorrow") : hi ? `${days} दिन में` : `In ${days} days`;
  return (
    <Link href={festivalHref(f.slug)} className="group flex h-full w-full flex-col overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-lift">
      <div className="flex items-start gap-4 p-5">
        <div className="grid w-16 shrink-0 place-items-center rounded-2xl py-2 ring-1 ring-inset ring-ink/10" style={{ background: f.color ?? "#7955E9", color: inkOn(f.color ?? "#7955E9") }}>
          <span className="text-2xl font-extrabold leading-none">{formatIndia(f.date, { day: "numeric" })}</span>
          <span className="text-xs font-bold uppercase">{formatIndia(f.date, { month: "short" }, hi ? "hi-IN" : "en-IN")}</span>
        </div>
        <div className="min-w-0">
          <p className={`font-display text-lg font-bold leading-tight ${locale === "hi" ? "hindi" : ""}`}>{locale === "hi" && f.nameHi ? f.nameHi : f.name}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`rounded-full px-2 py-0.5 font-bold ${TYPE_STYLE[f.type] ?? "bg-ink/5"}`}>{hi ? TYPE_HI[f.type] ?? typeLabel(f.type) : typeLabel(f.type)}</span>
            <span className="font-semibold text-coral">{when}</span>
            {f.isTentative && <span className="text-muted" title="Lunar date — may vary by a day by region">· {hi ? "संभावित" : "tentative"}</span>}
          </p>
        </div>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-1.5 px-5 pb-5">
        {f.templates.slice(0, 3).map((t) => (
          <div key={t.id} className="aspect-square overflow-hidden rounded-xl bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img decoding="async" src={thumbSrc(t)} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
          </div>
        ))}
        {f.templates.length === 0 && <p className="col-span-3 flex items-center gap-2 text-sm text-muted"><CalendarDays className="size-4" /> {hi ? "डिज़ाइन जल्द आ रहे हैं" : "Designs coming soon"}</p>}
      </div>
    </Link>
  );
}

export function BusinessGrid({ industries, locale }: { industries: { slug: string; name: string; nameHi: string | null; icon: string | null; color: string | null; _count: { templates: number } }[]; locale: "en" | "hi" }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {industries.map((ind, i) => (
        <Reveal key={ind.slug} delay={(i % 4) * 0.05}>
          <Link href={`/business/${ind.slug}`} className="group relative flex h-36 flex-col justify-between overflow-hidden rounded-3xl p-5 text-white transition hover:-translate-y-1 hover:shadow-lift" style={{ background: `linear-gradient(140deg, ${ind.color ?? "#7955E9"}, ${shade(ind.color ?? "#7955E9")})` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img decoding="async" loading="lazy" src={`/api/icons/svg?name=${encodeURIComponent(ind.icon ?? "ph:storefront-fill")}&color=%23ffffff`} alt="" className="absolute -bottom-4 -right-4 size-28 opacity-25 transition duration-500 group-hover:rotate-[-8deg] group-hover:scale-110" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img decoding="async" loading="lazy" src={`/api/icons/svg?name=${encodeURIComponent(ind.icon ?? "ph:storefront-fill")}&color=%23ffffff`} alt="" className="size-8" />
            <div className="relative">
              <p className={`text-lg font-bold leading-tight ${locale === "hi" ? "hindi" : ""}`}>{locale === "hi" && ind.nameHi ? ind.nameHi : ind.name}</p>
              <p className="text-sm text-white/80">{ind._count.templates} {locale === "hi" ? "डिज़ाइन" : "designs"}</p>
            </div>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}

/** Dark letters on light colours (Republic Day is white), white letters on the rest. */
function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 165 ? "#101828" : "#ffffff";
}

function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 60);
  const g = Math.max(0, ((n >> 8) & 255) - 60);
  const b = Math.max(0, (n & 255) - 60);
  return `rgb(${r},${g},${b})`;
}

export const FAQS = [
  { q: "Is Kalavix free to use?", a: "Yes. Browsing templates, designing, editing and saving are always free, and every new account gets 20 free credits for downloads. When you need more, recharge from ₹19 or pick a monthly membership." },
  { q: "How do credits work?", a: "Credits are used when you download: 1 for a standard PNG, JPG or PDF, 2 for HD, 3 for a premium template or transparent PNG, and 5 for a video. If more than one applies, only the highest counts, and downloading the same design again within 24 hours is free if you haven't changed it. Removing a photo's background in the editor also uses credits; the price is on the button. Bought credits never expire; membership credits reset every month." },
  { q: "Can I add my logo, phone number and address automatically?", a: "Save your details once in Brand Kit. In the editor, click “Add your business details” and Kalavix fills the name, logo, phone, WhatsApp, website and address into the template — shrinking text so it always fits." },
  { q: "Are the templates safe to use for my business?", a: "Every template is an original Kalavix design with editable layers. Photos you add from Openverse or Wikimedia Commons are filtered to licences that allow commercial use, and their attribution is saved with the asset." },
  { q: "Do you have Hindi templates?", a: "Yes — there are Hindi versions of festival greetings, offers and invitations, with Devanagari fonts like Mukta, Baloo 2, Rozha One and Tiro Devanagari built in. The whole site can also be switched to हिन्दी." },
  { q: "Which download formats are supported?", a: "PNG, JPG, PDF, transparent PNG and animated video (MP4, plays on WhatsApp and Instagram), on every plan, up to 4× print resolution. Plus and higher memberships include premium templates and HD without the extra credits." },
  { q: "How do festival dates work?", a: "The calendar lists upcoming Indian festivals and important days. Festivals that follow the lunar calendar are marked “tentative”, since the date can vary by a day by region or moon sighting." },
];

/** The same questions in Hindi, in the same order as FAQS. */
const FAQS_HI: typeof FAQS = [
  { q: "क्या Kalavix फ़्री है?", a: "हाँ। टेम्पलेट देखना, डिज़ाइन बनाना, एडिट करना और सेव करना हमेशा फ़्री है, और हर नए अकाउंट को डाउनलोड के लिए 20 फ़्री क्रेडिट मिलते हैं। और चाहिए हों तो ₹19 से रिचार्ज करें या मंथली मेंबरशिप लें।" },
  { q: "क्रेडिट कैसे काम करते हैं?", a: "क्रेडिट डाउनलोड करने पर लगते हैं: स्टैंडर्ड PNG, JPG या PDF के लिए 1, HD के लिए 2, प्रीमियम टेम्पलेट या ट्रांसपेरेंट PNG के लिए 3, और वीडियो के लिए 5। अगर एक से ज़्यादा लागू हों, तो सिर्फ़ सबसे ज़्यादा वाला गिना जाता है, और 24 घंटे के अंदर वही डिज़ाइन बिना बदले दोबारा डाउनलोड करना फ़्री है। एडिटर में फ़ोटो का बैकग्राउंड हटाने पर भी क्रेडिट लगते हैं; कीमत बटन पर लिखी है। ख़रीदे हुए क्रेडिट कभी एक्सपायर नहीं होते; मेंबरशिप के क्रेडिट हर महीने नए मिलते हैं।" },
  { q: "क्या लोगो, फ़ोन नंबर और पता अपने आप जुड़ सकते हैं?", a: "अपनी जानकारी एक बार ब्रांड किट में सेव करें। फिर एडिटर में “Add your business details” दबाएँ, और Kalavix नाम, लोगो, फ़ोन, WhatsApp, वेबसाइट और पता टेम्पलेट में भर देगा। टेक्स्ट का साइज़ जगह के हिसाब से अपने आप ठीक हो जाता है।" },
  { q: "क्या मैं ये टेम्पलेट अपने बिज़नेस के लिए इस्तेमाल कर सकता/सकती हूँ?", a: "हाँ। हर टेम्पलेट Kalavix का अपना ओरिजिनल डिज़ाइन है, जिसकी हर लेयर बदली जा सकती है। Openverse और Wikimedia Commons से सिर्फ़ वही फ़ोटो दिखाई जाती हैं जिनका लाइसेंस बिज़नेस में इस्तेमाल की इजाज़त देता है, और फ़ोटोग्राफ़र का क्रेडिट फ़ोटो के साथ सेव रहता है।" },
  { q: "क्या हिंदी टेम्पलेट भी हैं?", a: "हाँ। त्योहार की शुभकामनाएँ, ऑफ़र और निमंत्रण हिंदी में भी हैं, और Mukta, Baloo 2, Rozha One और Tiro Devanagari जैसे हिंदी फ़ॉन्ट पहले से मौजूद हैं। साइट की भाषा भी हिंदी में बदली जा सकती है।" },
  { q: "डाउनलोड किन फ़ॉर्मेट में होता है?", a: "PNG, JPG, PDF, ट्रांसपेरेंट PNG और एनिमेटेड वीडियो (MP4, जो WhatsApp और Instagram पर चलता है)। ये हर प्लान में मिलते हैं, 4× प्रिंट क्वालिटी तक। Plus और उससे ऊपर की मेंबरशिप में प्रीमियम टेम्पलेट और HD पर अतिरिक्त क्रेडिट नहीं लगते।" },
  { q: "त्योहारों की तारीखें कैसे तय होती हैं?", a: "कैलेंडर में आने वाले भारतीय त्योहार और ख़ास दिन दिखते हैं। चाँद के हिसाब से आने वाले त्योहारों पर “tentative” लिखा होता है, क्योंकि जगह या चाँद दिखने के हिसाब से तारीख एक दिन आगे-पीछे हो सकती है।" },
];

export const faqsFor = (locale: "en" | "hi") => (locale === "hi" ? FAQS_HI : FAQS);

export function FAQ({ locale }: { locale: "en" | "hi" }) {
  return (
    <div className="mx-auto max-w-3xl divide-y divide-line rounded-3xl border border-line bg-white">
      {faqsFor(locale).map((f) => (
        <details key={f.q} className="group p-6 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold">
            {f.q}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper text-xl transition group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
