import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Terms of Service", description: "The rules for using Kalavix." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="27 December 2026">
      <p>These terms apply to your use of Kalavix (kalavix.in). By creating an account or using the website, you agree to them. Please also read our <Link href="/privacy">Privacy Policy</Link>.</p>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>Give accurate details and keep your password safe. You are responsible for activity on your account.</li>
          <li>You can sign up with an email and password or with Google. One email address means one account.</li>
          <li>We may suspend accounts that break these terms or put other users or the service at risk.</li>
        </ul>
      </section>

      <section>
        <h2>Your designs and uploads</h2>
        <ul>
          <li>You own the content you upload and the designs you create. You give Kalavix permission to store, process and display them only so we can provide the service to you.</li>
          <li>Only upload logos, photos and text you have the right to use.</li>
          <li>Don’t use Kalavix to create anything illegal, misleading, hateful, sexually explicit, or that infringes someone else’s rights or trademarks.</li>
        </ul>
      </section>

      <section>
        <h2>Templates and images</h2>
        <p>Kalavix templates may be used in your designs for personal and business purposes, including printed material and social media. You may not resell or redistribute the templates themselves (for example as your own template pack). Photos from free libraries keep their own licences, which are shown with each photo.</p>
      </section>

      <section>
        <h2>Plans and payments</h2>
        <ul>
          <li>Kalavix has a free plan and paid plans. Prices and limits are shown on the <Link href="/pricing">Pricing</Link> page and include applicable taxes unless stated.</li>
          <li>Payments are processed by Razorpay. A paid plan runs for the period you bought (monthly or yearly).</li>
          <li>Refunds and cancellations follow our <Link href="/refund-policy">Refund & Cancellation Policy</Link>. For a payment problem, contact us at <Contact />.</li>
          <li>Credits are used for downloads, have no cash value and can’t be transferred. The free welcome credits are given once per email address.</li>
          <li>We may change prices in future; changes won’t affect a period you have already paid for.</li>
        </ul>
      </section>

      <section>
        <h2>Service availability</h2>
        <p>We work to keep Kalavix running smoothly, but it is provided “as is” and may occasionally be unavailable or change. Please keep copies of important designs by downloading them.</p>
      </section>

      <section>
        <h2>Limitation of liability</h2>
        <p>To the extent allowed by law, Kalavix is not liable for indirect or consequential losses, and our total liability is limited to the amount you paid us in the 12 months before the claim.</p>
      </section>

      <section>
        <h2>Ending your use</h2>
        <p>You can stop using Kalavix at any time and ask us to delete your account. We may end or suspend access for serious or repeated breaches of these terms.</p>
      </section>

      <section>
        <h2>Law and contact</h2>
        <p>These terms are governed by the laws of India. We may update them and will change the date above when we do. Questions: <Contact />.</p>
      </section>
    </LegalPage>
  );
}
