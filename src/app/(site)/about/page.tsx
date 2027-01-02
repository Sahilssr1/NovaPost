import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Globe2, IndianRupee, Languages, Palette, ShieldCheck, Sparkles } from "lucide-react";

export const metadata: Metadata = pageMeta({ title: "About Kalavix", fullTitle: true, description: "Kalavix helps Indian shops, small businesses and creators make festival wishes, offers, invites and reels in minutes, in Hindi and English.", path: "/about" });

const POINTS = [
  { icon: Sparkles, title: "Ready in minutes", body: "Pick a template, change the words and photo, add your logo and number in one click, and download." },
  { icon: Languages, title: "Hindi and English", body: "Hindi templates, Devanagari fonts and Hindi typing: type “diwali” and get दिवाली." },
  { icon: Palette, title: "Made for Indian occasions", body: "Diwali, Holi, Eid, Raksha Bandhan, weddings, shop openings, admissions and every daily wish." },
  { icon: IndianRupee, title: "Fair, simple prices", body: "Designing and saving are free. You pay when you download or remove a photo's background, from ₹19, by UPI, card or netbanking." },
  { icon: ShieldCheck, title: "Safe to use", body: "Original Kalavix templates, and photos filtered to licences that allow business use." },
  { icon: Globe2, title: "Share anywhere", body: "Download for WhatsApp, Instagram, Facebook and print, or share a link straight from the editor." },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">About us</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Good-looking posts for every Indian business, without a designer</h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-ink/80">
        Kalavix started with a simple idea: the shop owner, the tuition teacher and the local restaurant should be able to post a beautiful festival
        wish or offer every day, in their own language, in a few minutes, from their phone. Hire a designer for every Diwali offer? Not needed.
      </p>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {POINTS.map((p) => (
          <div key={p.title} className="rounded-3xl border border-line bg-white p-6">
            <span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand"><p.icon className="size-5" /></span>
            <h2 className="mt-4 font-display text-lg font-bold">{p.title}</h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">{p.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-3xl bg-night p-8 text-white sm:p-10">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          Har din, <span className="text-sun">har tyohaar,</span> <span className="text-coral">har business</span> ke liye.
        </h2>
        <p className="mt-3 max-w-2xl text-white/75">Designers can also join as creators and earn from every download of their templates.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/templates" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-ink hover:bg-sun">Browse templates</Link>
          <Link href="/creators" className="rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/10">Become a creator</Link>
          <Link href="/contact" className="rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/10">Contact us</Link>
        </div>
      </div>
    </div>
  );
}
