import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { LegalPage, OfficerCard, businessInfo } from "@/components/legal/LegalPage";
import { socialLinks, whatsappLink } from "@/lib/business";

export const metadata: Metadata = pageMeta({ title: "Contact us", description: "Get help with Kalavix: payments, credits, memberships, privacy requests and your account.", path: "/contact" });
export const dynamic = "force-dynamic";

export default function ContactPage() {
  const biz = businessInfo();
  const wa = whatsappLink();
  const social = socialLinks();
  const rows = [
    biz.email && { icon: Mail, label: "Email", value: <a href={`mailto:${biz.email}`}>{biz.email}</a> },
    biz.phone && { icon: Phone, label: wa ? "Phone" : "Phone / WhatsApp", value: <a href={`tel:${biz.phone.replace(/\s/g, "")}`}>{biz.phone}</a> },
    wa && { icon: MessageCircle, label: "WhatsApp", value: <a href={wa} target="_blank" rel="noopener noreferrer">Chat with us</a> },
    biz.address && { icon: MapPin, label: "Address", value: <span className="whitespace-pre-line">{biz.address}</span> },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: React.ReactNode }[];
  return (
    <LegalPage title="Contact us">
      <p>Need help with a design, a payment, credits or your membership? Get in touch and we’ll reply within 2 working days (Monday to Saturday, 10 am – 6 pm IST).</p>

      <div className="grid gap-4 sm:grid-cols-2">
        {rows.map((r) => (
          <div key={r.label} className="flex gap-4 rounded-3xl border border-line bg-white p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><r.icon className="size-5" /></span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-muted">{r.label}</p>
              <p className="mt-1 break-words font-semibold text-ink">{r.value}</p>
            </div>
          </div>
        ))}
      </div>

      {social.length > 0 && <p>Follow us: {social.map((s, i) => <span key={s.name}>{i > 0 && " · "}<a href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a></span>)}</p>}

      <section>
        <h2>About us</h2>
        <p>Kalavix is an Indian design platform for festival wishes, business posts and everyday marketing{biz.name ? `, operated by ${biz.name}` : ""}.</p>
      </section>

      <section>
        <h2>Privacy requests and complaints</h2>
        <p>To see, correct or delete your personal data, open <Link href="/dashboard/settings#privacy">Settings → Your privacy</Link>. For a complaint about your data, a design or our service, write to:</p>
        <OfficerCard />
      </section>

      <section>
        <h2>Payments and refunds</h2>
        <p>
          For a payment problem, include the date, amount and the Razorpay payment ID from <Link href="/dashboard/subscription">Dashboard → Subscription</Link>. Read the{" "}
          <Link href="/refund-policy">Refund & Cancellation Policy</Link>, <Link href="/terms">Terms & Conditions</Link> and <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
