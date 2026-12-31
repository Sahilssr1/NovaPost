import type { Metadata } from "next";
import { faqSchema, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { isValidElement } from "react";
import Link from "next/link";
import { CreditCard, Download, Gift, LifeBuoy, Palette, PenTool, Rocket, UserCog } from "lucide-react";
import { FAQS } from "@/components/marketing/Sections";
import { supportEmail } from "@/components/legal/LegalPage";

export const metadata: Metadata = pageMeta({ title: "Help & FAQ", description: "Answers about templates, editing, Hindi typing, downloads, credits, payments, plans, privacy and your Kalavix account.", path: "/help" });

type QA = { q: string; a: React.ReactNode };

const fromHome = (q: string) => FAQS.find((f) => f.q === q)!;

const GROUPS: { id: string; icon: typeof Rocket; title: string; items: QA[] }[] = [
  {
    id: "start",
    icon: Rocket,
    title: "Getting started",
    items: [
      fromHome("Is Kalavix free to use?"),
      { q: "How do I make my first design?", a: <>Open <Link href="/templates">Templates</Link>, tap one you like, change the words and photos, then tap <b>Download</b>. Everything saves on its own.</> },
      fromHome("Can I add my logo, phone number and address automatically?"),
      fromHome("Do you have Hindi templates?"),
    ],
  },
  {
    id: "editing",
    icon: PenTool,
    title: "Editing",
    items: [
      { q: "How do I type in Hindi?", a: <>Double-click a text and switch on <b>हिं Hindi typing</b>. Type in English letters (for example <i>shubh diwali</i>) and press space: it becomes <b>शुभ दिवाली</b>. Tap a suggestion to pick another spelling, or press Backspace to get the English word back.</> },
      { q: "How do I put a photo in a circle or heart?", a: <>Go to <b>Elements → Photo frames</b>, tap a shape and pick a photo. To change an existing photo, select it and choose a shape under <b>Frame</b>. Double-click the photo to move or zoom it inside the frame.</> },
      { q: "How do I change a colour?", a: "Select the text, shape or picture and use the Colour box in the panel on the right (on phones, tap Edit). Flat one-colour pictures can be recoloured too." },
      { q: "Can I change the size for Instagram story or WhatsApp status?", a: "Yes. Tap Resize at the top of the editor and pick a size. Your design is rearranged to fit." },
      { q: "I made a mistake. Can I undo?", a: "Use the Undo and Redo arrows at the top (Ctrl+Z / Ctrl+Y on a computer). Older versions are also saved automatically." },
    ],
  },
  {
    id: "downloads",
    icon: Download,
    title: "Downloads & sharing",
    items: [
      fromHome("How do credits work?"),
      fromHome("Which download formats are supported?"),
      { q: "How do I share on WhatsApp?", a: <>Tap <b>Share</b> at the top of the editor to send a view link, or download the design: on phones a <b>Share to WhatsApp & more</b> button appears straight after the download, so you can post it to a chat or your Status.</> },
      { q: "I deleted a design by mistake. Can I get it back?", a: <>Yes. Open <Link href="/dashboard/trash">Trash</Link> and press <b>Restore</b>. Deleted designs stay there for 30 days.</> },
      { q: "Can I go back to an earlier version of my design?", a: <>Yes. In the editor, open <b>Version history</b> (the clock at the top, or in the Properties panel on phones), pick a time and press <b>Restore this version</b>.</> },
      { q: "Why does a photo ask me to add a credit?", a: "Some free photos (from Openverse or Wikimedia Commons) are under a CC BY licence. They are free for business use as long as the photographer is credited, so add the credit shown to your caption or design." },
    ],
  },
  {
    id: "payments",
    icon: CreditCard,
    title: "Payments & plans",
    items: [
      { q: "How can I pay?", a: "UPI, debit or credit cards and netbanking, securely through Razorpay. Kalavix never sees your card details." },
      { q: "Does my plan renew on its own?", a: <>No. Plans don&apos;t renew automatically, so you&apos;re never charged without asking. We email you a few days before your plan ends, and you can renew from <Link href="/dashboard/subscription">Subscription</Link>.</> },
      { q: "Do my credits expire?", a: "Credits you buy never expire. Monthly plan credits reset each month and are used first." },
      { q: "I paid but didn't get my credits.", a: <>This is usually fixed within a few minutes. If not, <Link href="/contact">contact us</Link> with the payment time and amount and we&apos;ll sort it out. See the <Link href="/refund-policy">refund policy</Link> for refunds.</> },
    ],
  },
  {
    id: "creators",
    icon: Palette,
    title: "Earning as a creator",
    items: [
      { q: "How can I sell my designs on Kalavix?", a: <>Apply on the <Link href="/creators">creators page</Link>. Once you are approved, make a design from a blank page and send it for review from your <Link href="/dashboard/creator">creator page</Link>. We publish the good ones as templates.</> },
      { q: "How much do creators earn?", a: <>You earn when a paying customer downloads your template. The amount depends on the template&apos;s tier and on what the customer paid for the credits used. Each customer counts once per template. The current rates are on the <Link href="/creators">creators page</Link>.</> },
      { q: "When do creators get paid?", a: <>Earnings are held first in case of refunds, then sent to your UPI ID with the monthly payout once you reach the minimum. Your <Link href="/dashboard/creator">creator page</Link> shows what is on hold, ready and paid.</> },
      { q: "Why do you ask creators for a PAN?", a: <>Tax may have to be held back from payouts under Indian law. Only Kalavix administrators can see your PAN. Read more in our <Link href="/privacy">Privacy Policy</Link>.</> },
      { q: "Why can't I submit my design?", a: "Designs that started from a Kalavix template, or from a design someone shared with you, can't be submitted. Start from a blank page and use your own pictures or ones from the Photos panel." },
    ],
  },
  {
    id: "invites",
    icon: Gift,
    title: "Invites, affiliates & ambassadors",
    items: [
      { q: "How do I invite friends?", a: <>Open <Link href="/dashboard/refer">Refer &amp; Earn</Link> and share your link or code on WhatsApp, Telegram, Facebook or Instagram. The current rewards are on the <Link href="/partners">programmes page</Link>.</> },
      { q: "Why is my invite still pending?", a: "An invite counts after three steps: your friend has a checked account, has paid for the first time, and has made a first design. Only signing up gives no reward." },
      { q: "How do I earn money as an affiliate partner or ambassador?", a: <>Apply on the <Link href="/partners">programmes page</Link>. Once we accept you, you get your own link and earn commission when your customers buy a plan.</> },
      { q: "When can I withdraw my commission?", a: <>Commission waits first in case of refunds. After that it becomes your available balance, and you can ask for a payout to your UPI ID or bank account once you reach the minimum.</> },
      { q: "What happens when an invited customer gets a refund?", a: "The commission and the unused rewards for that payment are taken back." },
    ],
  },
  {
    id: "account",
    icon: UserCog,
    title: "Account & privacy",
    items: [
      { q: "I forgot my password.", a: <>Use <Link href="/forgot-password">Forgot password</Link> on the login page and we&apos;ll email you a link to set a new one.</> },
      { q: "Why do I need a code to sign up?", a: "We email a 6-digit code to check the email address is really yours. It keeps fake accounts out and makes sure password reset emails reach you." },
      { q: "How do I delete my account?", a: <>Go to <Link href="/dashboard/settings">Settings</Link> and scroll to <b>Delete my account</b>. Your designs, uploads and brand kits are removed. Payment records are kept without your name, as Indian tax law requires.</> },
      { q: "What do you do with my data?", a: <>We use it to run your account and never sell it. The <Link href="/privacy">Privacy Policy</Link> lists each kind of data, why we need it and how long we keep it.</> },
      { q: "How do I download or correct my data?", a: <>Go to <Link href="/dashboard/settings#privacy">Settings → Your privacy</Link>. You can download everything in one file, or send us a request. We answer within 30 days.</> },
    ],
  },
];

/** The words of an answer, without its links and bold type (for the structured data). */
function plain(n: React.ReactNode): string {
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(plain).join("");
  return isValidElement<{ children?: React.ReactNode }>(n) ? plain(n.props.children) : "";
}

export default function HelpPage() {
  const email = supportEmail();
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <JsonLd data={faqSchema(GROUPS.flatMap((g) => g.items.map((f) => ({ q: f.q, a: plain(f.a) }))))} />
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Help centre</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">How can we help?</h1>
      <p className="mt-3 text-lg text-muted">Quick answers about designing, downloading, payments and your account.</p>

      <nav aria-label="Help topics" className="mt-8 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:border-brand hover:text-brand">
            <g.icon className="size-4" /> {g.title}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-10">
        {GROUPS.map((g) => (
          <section key={g.id} id={g.id} className="scroll-mt-24">
            <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-bold"><g.icon className="size-5 text-brand" /> {g.title}</h2>
            <div className="divide-y divide-line rounded-3xl border border-line bg-white">
              {g.items.map((f) => (
                <details key={f.q} className="group p-5 sm:p-6 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                    {f.q}
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper text-xl transition group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <div className="mt-3 leading-7 text-muted [&_a]:font-semibold [&_a]:text-brand">{f.a}</div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-start gap-4 rounded-3xl bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-brand"><LifeBuoy className="size-5" /></span>
          <div>
            <p className="font-bold">Still need help?</p>
            <p className="text-sm text-ink/70">We reply within 2 working days{email ? ` at ${email}` : ""}.</p>
          </div>
        </div>
        <Link href="/contact" className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white hover:brightness-110">Contact us</Link>
      </div>
    </div>
  );
}
