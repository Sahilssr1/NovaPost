import type { Metadata } from "next";
import Link from "next/link";
import { analyticsId } from "@/components/Analytics";
import { CookieSettingsLink } from "@/components/CookieConsent";
import { Contact, LegalPage, LegalTable } from "@/components/legal/LegalPage";
import { LEGAL_UPDATED } from "@/lib/privacy";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Cookie Policy", description: "Every cookie Kalavix uses, what it does, how long it stays, and how to change your choice.", path: "/cookie-policy" });
export const dynamic = "force-dynamic";

export default function CookiePolicyPage() {
  const stats = !!analyticsId();
  return (
    <LegalPage title="Cookie Policy" updated={LEGAL_UPDATED} path="/cookie-policy">
      <p>Cookies are small notes a website saves in your browser. Kalavix (kalavix.in) uses a few that the site needs, and Google Analytics only if you say yes. We use no advertising cookies.</p>

      <section>
        <h2>Your choice</h2>
        <p>On your first visit we ask whether we may count visits. “Reject” and “Accept” take one tap each, and the site works the same either way. We ask again after a year.</p>
        {stats ? (
          <p className="mt-4"><CookieSettingsLink className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 font-semibold text-white hover:brightness-110">Change my cookie choice</CookieSettingsLink></p>
        ) : (
          <p className="mt-3">Visit statistics are switched off on this site at the moment, so there is nothing to choose.</p>
        )}
        <p className="mt-4">You can also delete or block cookies in your browser. If you block the necessary ones, you can’t stay logged in.</p>
      </section>

      <section>
        <h2>Necessary cookies</h2>
        <p>These are needed for what you ask the site to do, so they don’t wait for your consent.</p>
        <LegalTable
          head={["Name", "What it does", "Stays for"]}
          rows={[
            ["np_session", "Keeps you logged in", "30 days, or until you log out"],
            ["np_lang", "Remembers English or Hindi", "1 year"],
            ["kx-theme", "Remembers the light or dark look", "1 year"],
            ["kx_google", "Protects the log-in while you use “Continue with Google”", "10 minutes"],
            ["kx_ref", "Set only when you open an invite link. Remembers whose link it was, so the invite counts when you sign up", "30 days, or until you sign up"],
            ["kx_did", "Set when you sign up or log in. A random number that helps us notice one person with several accounts. It isn’t used for advertising or to follow what you do", "180 days"],
          ]}
        />
      </section>

      <section>
        <h2>Statistics cookies</h2>
        <p>Set only after you allow them. Google Analytics tells us how many people visit, which pages they open, their type of device and their rough area.</p>
        <LegalTable head={["Name", "What it does", "Stays for"]} rows={[["_ga", "Tells visitors apart, without their name", "Up to 2 years"], ["_ga_ followed by an ID", "Keeps the pages of one visit together", "Up to 2 years"]]} />
        <p className="mt-4">If you change your choice to no, we stop Google Analytics and delete these cookies from your browser.</p>
      </section>

      <section>
        <h2>Notes saved in your browser</h2>
        <p>These stay on your device and are not sent to us:</p>
        <ul>
          <li>your cookie choice and the light or dark look,</li>
          <li>colours you used lately and whether Hindi typing is on in the editor,</li>
          <li>until you close the tab: whether you have seen the opening animation, that an invite link was already counted, and the email you typed before pressing “Forgot password”.</li>
        </ul>
      </section>

      <section>
        <h2>Other companies</h2>
        <p>When you pay, the Razorpay window opens and Razorpay may set its own cookies to make the payment safe. When you use “Continue with Google”, you visit Google’s page, where Google’s cookies apply. Their own policies cover those.</p>
      </section>

      <section>
        <h2>Questions</h2>
        <p>Write to <Contact />. How we handle personal data in general is in the <Link href="/privacy">Privacy Policy</Link>.</p>
      </section>
    </LegalPage>
  );
}
