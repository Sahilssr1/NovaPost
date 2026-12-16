import type { Metadata } from "next";
import { BadgeIndianRupee, PenTool, ShieldCheck, Wallet } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCreatorConfig } from "@/lib/creators";
import { rupees } from "@/lib/creator-rules";
import { TIERS, TIER_INFO } from "@/lib/tiers";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Become a creator",
  description: "Design templates for Indian businesses and festivals on Kalavix and earn every time a customer downloads one. Paid monthly by UPI.",
};
export const dynamic = "force-dynamic";

const STEPS = [
  { icon: PenTool, title: "Apply", text: "Tell us your creator name, add a portfolio link and your UPI ID. We review applications in 2–3 working days." },
  { icon: ShieldCheck, title: "Submit designs", text: "Design from a blank page in the Kalavix editor and send it for review. We publish the good ones and tell you what to fix on the rest." },
  { icon: BadgeIndianRupee, title: "Earn per download", text: "Every time a paying customer downloads your template, you earn a fixed amount based on its tier." },
  { icon: Wallet, title: "Get paid by UPI", text: "Earnings are held for a few weeks in case of refunds, then sent to your UPI ID with the monthly payout." },
];

export default async function CreatorsPage() {
  const [user, cfg] = await Promise.all([getCurrentUser(), getCreatorConfig()]);
  const cta = user ? "/dashboard/creator" : "/signup?next=/dashboard/creator";
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      <section className="max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-wide text-coral">Kalavix creators</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl [text-wrap:balance]">Design for India's small businesses. Earn on every download.</h1>
        <p className="mt-4 text-lg text-muted [text-wrap:pretty]">Shop owners, restaurants and tutors use Kalavix for their festival posts and offers. Make the templates they need and get paid when they use them.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink href={cta} size="lg">{cfg.enabled ? "Apply to become a creator" : "See your creator page"}</ButtonLink>
        </div>
        {!cfg.enabled && <p className="mt-3 text-sm text-muted">New applications are paused right now.</p>}
      </section>

      <section aria-labelledby="how" className="mt-16">
        <h2 id="how" className="font-display text-2xl font-bold">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-card border border-line bg-white p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-deep"><s.icon className="size-5" /></span>
              <h3 className="mt-4 font-bold">{i + 1}. {s.title}</h3>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="earn" className="mt-16 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 id="earn" className="font-display text-2xl font-bold">What you earn</h2>
          <p className="mt-2 text-muted">A fixed amount per download by a paying customer. Our team picks each template's tier when it goes live, based on how much work and value it has.</p>
          <table className="mt-5 w-full overflow-hidden rounded-card border border-line bg-white text-left">
            <thead className="bg-paper text-sm text-muted"><tr><th className="px-4 py-3 font-semibold">Template tier</th><th className="px-4 py-3 text-right font-semibold">You earn per download</th></tr></thead>
            <tbody className="divide-y divide-line">
              {TIERS.map((t) => (
                <tr key={t}><td className="px-4 py-3"><span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ring-1 ring-line ${TIER_INFO[t].dot}`} />{TIER_INFO[t].label}</span></td><td className="px-4 py-3 text-right font-bold tabular-nums">{rupees(cfg.royaltyPaise[t])}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="rounded-card border border-line bg-white p-6">
          <h2 className="font-display text-xl font-bold">The rules</h2>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            <li><b className="text-ink">Your own work only.</b> No designs copied from Canva, Google Images or other sites, and no other brands' logos.</li>
            <li><b className="text-ink">Start from a blank page.</b> Designs made by editing a Kalavix template can't be submitted.</li>
            <li><b className="text-ink">Paid downloads count.</b> Downloads by customers who have bought a plan or credits. Your own downloads and free repeat downloads don't.</li>
            <li><b className="text-ink">{cfg.holdDays}-day hold.</b> Earnings wait {cfg.holdDays} days, then join the monthly UPI payout once you have at least {rupees(cfg.minPayoutPaise)}.</li>
            <li><b className="text-ink">PAN needed.</b> We ask for your PAN because tax may be deducted from payouts as Indian law requires.</li>
            <li><b className="text-ink">We can say no.</b> Kalavix may decline or remove any template, and pauses accounts that break these rules.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
