import { BadgeCheck, Crown, Languages, Timer } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { showcaseSrc } from "@/components/marketing/story/showcase";
import "./auth.css";

/** Photo cards in the showcase panel (same Pexels photos as the landing page). */
const COLLAGE = [
  { key: "wedding", title: "Wedding Invite", cls: "kx-a-c1" },
  { key: "diwali", title: "Diwali Greeting", cls: "kx-a-c2" },
  { key: "jewellery", title: "Jewellery Offer", cls: "kx-a-c3" },
];

const POINTS = [
  { icon: BadgeCheck, text: "Festival, business & invite templates" },
  { icon: Languages, text: "हिंदी + English, your logo in one click" },
  { icon: Timer, text: "Ready for WhatsApp & Instagram in 2 minutes" },
];

/** Frame for login / sign-up / password pages: premium showcase on the left, the form card on the right. */
export function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="kx-auth">
      <div className="mx-auto grid w-full max-w-[1180px] items-stretch gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.08fr_1fr] lg:gap-10 lg:py-10">
        {/* ---------- showcase (desktop) ---------- */}
        <aside className="kx-a-panel hidden lg:flex" aria-hidden="true">
          <div className="kx-a-glow kx-a-glow1" />
          <div className="kx-a-glow kx-a-glow2" />
          <p className="kx-a-eyebrow"><Crown className="size-3.5" /> Kalavix Premium</p>
          <h2 className="kx-a-head">
            Designs that make
            <br />
            your business <span>shine.</span>
          </h2>
          <div className="kx-a-collage">
            {COLLAGE.map((c) => (
              <figure key={c.key} className={`kx-a-card ${c.cls}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={showcaseSrc(c.key)} alt="" />
                <figcaption>
                  <b>{c.title}</b>
                  <span><Crown /> Premium</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <ul className="kx-a-points">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text}><Icon className="size-4 shrink-0" /> {text}</li>
            ))}
          </ul>
        </aside>

        {/* ---------- form ---------- */}
        <main className="flex items-center justify-center">
          <div className="kx-a-form w-full max-w-[440px]">
            {/* phones and tablets: a small fan of photos instead of the big panel */}
            <div className="kx-a-mini" aria-hidden="true">
              {COLLAGE.map((c) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={c.key} src={showcaseSrc(c.key)} alt="" />
              ))}
            </div>
            <LogoMark className="mb-5 hidden h-9 w-auto lg:block" />
            <h1 className="font-display text-[clamp(1.6rem,4.5vw,2rem)] font-extrabold leading-tight tracking-tight">{title}</h1>
            <p className="mb-6 mt-1.5 text-[15px] text-muted">{sub}</p>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
