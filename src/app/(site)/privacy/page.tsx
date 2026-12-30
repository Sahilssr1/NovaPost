import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal/LegalPage";
import { CookieSettingsLink } from "@/components/CookieConsent";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Kalavix collects, uses and protects your information." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="29 December 2026">
      <p>This policy explains what information Kalavix (kalavix.in) collects when you use the website, why, and the choices you have. By using Kalavix you agree to this policy.</p>

      <section>
        <h2>Information we collect</h2>
        <ul>
          <li><b>Account details</b> — your name, email address and a securely hashed password. If you choose “Continue with Google”, we receive your name, email address and whether Google has verified that email. We do not receive your Google password.</li>
          <li><b>Your content</b> — designs you create, images and logos you upload, and your brand kit (business name, phone, address, colours, fonts, social handles).</li>
          <li><b>Payments</b> — if you buy a plan, payment is processed by Razorpay. We keep the plan, amount, date and Razorpay reference. We never see or store the card, UPI or bank details you pay with. For the tax invoice we also keep your state and, if you give them, your company name, address and GSTIN.</li>
          <li><b>Creators</b> — if you apply to our creator program: your creator name, portfolio link, a short text about you, your UPI ID (to pay you) and your PAN (for tax on payouts). We also keep a record of your earnings and payouts. Your creator name is shown on your templates; your UPI ID and PAN are seen only by Kalavix administrators.</li>
          <li><b>Usage</b> — basic activity such as log-ins, downloads and which templates are used, plus technical data like IP address and browser type, used for security and to improve Kalavix.</li>
        </ul>
      </section>

      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To create and secure your account and keep you signed in.</li>
          <li>To save, show and export your designs, and to fill your brand details into templates.</li>
          <li>To process payments and manage your plan.</li>
          <li>To review creators’ designs, pay creators and meet tax rules on those payouts.</li>
          <li>To prevent abuse, fix problems and improve templates and features.</li>
          <li>To contact you about your account or important changes. We do not send marketing emails without your consent.</li>
        </ul>
        <p className="mt-3">We do <b>not</b> sell your personal information, and we do not use it for advertising.</p>
      </section>

      <section>
        <h2>Google sign-in</h2>
        <p>When you use “Continue with Google”, Kalavix only requests your basic profile (name and email address) to create or sign in to your Kalavix account. This information is not shared with third parties, not used for advertising, and Kalavix’s use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.</p>
      </section>

      <section>
        <h2>Who we share it with</h2>
        <p>Only with services needed to run Kalavix, and only what they need:</p>
        <ul>
          <li>Our hosting provider, which stores the website and its database.</li>
          <li>Razorpay, to process payments.</li>
          <li>Google, for “Continue with Google” sign-in and for Google Analytics visit statistics.</li>
          <li>Google Input Tools, only when you switch on Hindi typing in the editor: the English-letter words you type are sent to get their Hindi spelling.</li>
          <li>Optional features such as AI writing or background removal, which send the text or image you choose to the provider that performs the task.</li>
          <li>For creators who are paid: our bank or UPI app (your UPI ID and the amount), and our accountant and the tax department (your PAN and payouts).</li>
          <li>Authorities, if required by law.</li>
        </ul>
      </section>

      <section id="cookies">
        <h2>Cookies</h2>
        <p>Kalavix uses a small number of essential cookies: one to keep you logged in, one to remember your language, and a short-lived one during Google sign-in.</p>
        <p className="mt-3">We also use <b>Google Analytics</b> to understand how many people visit and which pages are useful. It sets cookies that count visits and pages viewed; IP addresses are anonymised, and we do not use it for advertising. Google Analytics runs only if you press “Accept” in the cookie bar. If you press “Reject”, the site works the same and no analytics cookies are set. We do not use advertising cookies.</p>
        <p className="mt-3">You can change your choice at any time: <CookieSettingsLink className="font-semibold text-brand underline underline-offset-2">open cookie settings</CookieSettingsLink> (also at the bottom of every page).</p>
      </section>

      <section>
        <h2>Keeping and deleting your data</h2>
        <p>We keep your information while your account is active. You can edit your profile and delete your designs and uploads at any time. You can delete your account yourself in <a href="/dashboard/settings">Settings → Delete my account</a>: your designs, uploads, brand kits and profile are removed straight away. Payment, credit and download records are kept, without your name or email, where tax law requires it. Invoices made out to a company with a GSTIN keep the company's name and address. If you were paid as a creator, we also keep your PAN, UPI ID and payout records for tax. Your templates that are already live stay on Kalavix without your name. We also keep a one-way code made from your email address, only so that the free welcome credits are given once; your email can’t be read back from it. You can also ask us at <Contact /> and we will do it within 30 days.</p>
      </section>

      <section>
        <h2>Security</h2>
        <p>Passwords are hashed, connections use HTTPS, and access to our systems is restricted. No service can be completely secure, so please use a strong password and keep it private.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>Kalavix is meant for businesses and adults. If you are under 18, please use Kalavix only with a parent or guardian’s consent.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>We may update this policy and will change the date above when we do. Questions or requests about your data: <Contact />.</p>
      </section>
    </LegalPage>
  );
}
