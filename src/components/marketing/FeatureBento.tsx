import Link from "next/link";
import { ArrowUpRight, BellRing, Play, QrCode, Sparkles } from "lucide-react";
import { FEATURES } from "@/lib/features";

/** Bento grid of Kalavix's core promises — each tile has a tiny CSS illustration. */
export function FeatureBento({ locale, resizeSample, upcoming }: { locale: "en" | "hi"; upcoming: string[]; resizeSample?: { id: string; updatedAt: Date } | null }) {
  const L = (en: string, hi: string) => (locale === "hi" ? hi : en);
  return (
    <div className="grid auto-rows-[minmax(200px,auto)] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* festival calendar — big */}
      <Tile href="/festivals" className="grain bg-brand-deep text-white sm:col-span-2 lg:row-span-2">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/15"><BellRing className="size-3.5 text-sun" /> {L("Never miss a festival", "कोई त्योहार न छूटे")}</span>
        <h3 className="mt-4 max-w-sm font-display text-3xl font-extrabold leading-tight sm:text-4xl">{L("A festival calendar that reminds you first.", "त्योहार कैलेंडर, जो पहले याद दिलाए।")}</h3>
        <p className="mt-2 max-w-md text-white/70">{L("Ready-made posts for 100+ Indian festivals and national days, with a nudge before each one — so your shop posts on time, every time.", "100+ भारतीय त्योहारों और राष्ट्रीय दिवसों की तैयार पोस्ट, हर एक से पहले याद दिलाने के साथ, ताकि आपकी दुकान हमेशा समय पर पोस्ट करे।")}</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-8">
          {upcoming.map((f, i) => (
            <span key={f} className={`rounded-xl px-3 py-2 text-sm font-semibold ${i === 0 ? "bg-sun text-ink" : "bg-white/10 text-white/85 ring-1 ring-white/10"}`}>
              {i === 0 && "⏰ "}{f}
            </span>
          ))}
        </div>
      </Tile>

      {/* brand kit */}
      <Tile href="/dashboard/brand" className="bg-coral text-white">
        <h3 className="font-display text-xl font-bold">{L("Your logo & number, everywhere.", "आपका लोगो और नंबर, हर जगह।")}</h3>
        <p className="mt-1 text-sm text-white/80">{L("Save your Brand Kit once. Apply it to any design in one tap.", "ब्रांड किट एक बार सेव करें, किसी भी डिज़ाइन में एक टैप में लगाएँ।")}</p>
        <div className="mt-auto flex items-center gap-3 rounded-2xl bg-white p-3 text-ink shadow-lg">
          <span className="grid size-10 place-items-center rounded-xl bg-sun font-display font-extrabold">SK</span>
          <span className="min-w-0 flex-1 space-y-1.5">
            <span className="block h-2.5 w-3/4 rounded-full bg-ink/80" />
            <span className="block h-2 w-1/2 rounded-full bg-ink/20" />
          </span>
          <span className="rounded-full bg-mint px-2 py-1 text-[11px] font-bold">Applied ✓</span>
        </div>
      </Tile>

      {/* bilingual */}
      <Tile href="/templates" className="bg-sun text-ink">
        <h3 className="font-display text-xl font-bold">{locale === "hi" ? "हिन्दी और English, दोनों।" : "Hindi & English, side by side."}</h3>
        <p className="mt-1 text-sm text-ink/70">{L("Devanagari fonts that render properly, plus English — in the same design.", "एक ही डिज़ाइन में सही दिखने वाले देवनागरी फ़ॉन्ट और English।")}</p>
        <div className="mt-auto flex items-end gap-2 font-display font-extrabold leading-none">
          <span className="hindi text-7xl">अ</span>
          <span className="pb-2 text-2xl text-ink/40">+</span>
          <span className="text-7xl">A</span>
        </div>
      </Tile>

      {/* AI (while AI is switched off, this spot shows UPI QR codes instead) */}
      {FEATURES.aiDesign ? (
      <Tile href="/ai" className="bg-mint text-ink">
        <h3 className="flex items-center gap-2 font-display text-xl font-bold"><Sparkles className="size-5 text-[#0F7B5C]" /> Words, written for you.</h3>
        <p className="mt-1 text-sm text-ink/70">Captions, offers and festival wishes in seconds.</p>
        <div className="mt-auto space-y-2 text-sm">
          <p className="ml-auto w-fit rounded-2xl rounded-br-md bg-white px-3 py-2 shadow-sm">Diwali offer for my sweet shop</p>
          <p className="w-fit rounded-2xl rounded-bl-md bg-ink px-3 py-2 text-white">🪔 Is Diwali, mithaas dugni! Flat 20% off on all gift boxes.</p>
        </div>
      </Tile>
      ) : (
      <Tile href="/create" className="bg-mint text-ink">
        <h3 className="flex items-center gap-2 font-display text-xl font-bold"><QrCode className="size-5 text-[#0F7B5C]" /> {L("Scan & pay, on every post.", "हर पोस्ट पर स्कैन करके पेमेंट।")}</h3>
        <p className="mt-1 text-sm text-ink/70">{L("Add your UPI, WhatsApp or website QR code to any design.", "किसी भी डिज़ाइन में UPI, WhatsApp या वेबसाइट का QR कोड जोड़ें।")}</p>
        <div className="mt-auto flex items-center gap-3">
          <span className="grid size-16 grid-cols-5 gap-[3px] rounded-xl bg-white p-2 shadow-sm" aria-hidden>
            {[1,1,1,0,1, 1,0,1,1,0, 1,1,0,1,1, 0,1,1,0,1, 1,0,1,1,1].map((on, i) => <span key={i} className={`rounded-[1px] ${on ? "bg-ink" : ""}`} />)}
          </span>
          <span className="rounded-2xl rounded-bl-md bg-ink px-3 py-2 text-sm text-white">Scan to pay ₹499 · UPI</span>
        </div>
      </Tile>
      )}

      {/* video */}
      <Tile href="/templates?kind=VIDEO" className="bg-night text-white">
        <h3 className="font-display text-xl font-bold">{L("Posts that move.", "चलती-फिरती पोस्ट।")}</h3>
        <p className="mt-1 text-sm text-white/70">{L("Animate any design and download a reel-ready video.", "किसी भी डिज़ाइन को एनिमेट करें और रील के लिए वीडियो डाउनलोड करें।")}</p>
        <div className="mt-auto flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-coral"><Play className="size-5 fill-white" /></span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><span className="block h-full w-2/3 rounded-full bg-gradient-to-r from-sun to-coral" /></span>
          <span className="text-xs tabular-nums text-white/60">0:06</span>
        </div>
      </Tile>

      {/* resize — full-width strip */}
      <Tile href="/create" className="border border-line bg-white text-ink sm:col-span-2 lg:col-span-4 lg:flex-row lg:items-center lg:gap-10">
        <div className="lg:max-w-md">
          <h3 className="font-display text-2xl font-bold">{L("One design. Every size.", "एक डिज़ाइन। हर साइज़।")}</h3>
          <p className="mt-1 text-muted">{L("Turn an Instagram post into a WhatsApp status, a story or a print flyer — without starting again.", "Instagram पोस्ट को WhatsApp स्टेटस, स्टोरी या प्रिंट फ़्लायर में बदलें, दोबारा शुरू किए बिना।")}</p>
        </div>
        <div className="mt-6 flex flex-1 flex-wrap items-end justify-center gap-x-5 gap-y-4 lg:mt-0 lg:justify-end">
          {[
            { f: "instagram-post", w: 104, h: 104, l: "Post 1:1", c: "ring-brand/25" },
            { f: "whatsapp-status", w: 66, h: 118, l: "Status 9:16", c: "ring-coral/30" },
            { f: "facebook-post", w: 168, h: 88, l: "Facebook 1.9:1", c: "ring-[#0F7B5C]/25" },
            { f: "flyer", w: 84, h: 118, l: "Flyer A4", c: "ring-amber-500/30" },
          ].map((s, i) => (
            <span key={s.f} className="flex flex-col items-center gap-2">
              {resizeSample ? (
                <img decoding="async"
                  src={`/api/templates/${resizeSample.id}/preview?w=360&f=2&format=${s.f}&v=${new Date(resizeSample.updatedAt).getTime()}`}
                  alt="" loading="lazy" width={s.w} height={s.h}
                  className={`rounded-lg bg-paper object-cover shadow-md ring-2 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-lg ${s.c}`}
                  style={{ width: s.w, height: s.h, transitionDelay: `${i * 50}ms` }}
                />
              ) : (
                <span className="rounded-lg bg-paper ring-2 ring-line" style={{ width: s.w, height: s.h }} />
              )}
              <span className="text-xs font-semibold text-muted">{s.l}</span>
            </span>
          ))}
        </div>
      </Tile>
    </div>
  );
}

function Tile({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={`group relative flex flex-col overflow-hidden rounded-[2rem] p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-7 ${className}`}>
      <ArrowUpRight className="absolute right-5 top-5 size-5 opacity-0 transition group-hover:opacity-70" />
      {children}
    </Link>
  );
}
