import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/business";
import { LEGAL_UPDATED, REPLY_DAYS } from "@/lib/privacy";
import { getLocale } from "@/lib/locale";
import { pageMeta } from "@/lib/seo";
import { Contact, LegalPage, LegalTable, OfficerCard } from "@/components/legal/LegalPage";

export const metadata: Metadata = pageMeta({ title: "Privacy Policy", description: "What personal data Kalavix collects, why, who gets it, how long it is kept, and how to use your rights under India's DPDP Act, 2023.", path: "/privacy" });
export const dynamic = "force-dynamic"; // contact details come from the server's settings

const SHORT = {
  en: ["We collect what we need to run your account: name, email, your designs and, if you buy, payment records.", "We don't sell your data and we show no ads.", "Visit statistics run only if you allow them.", "You can download your data, correct it or delete your account yourself in Settings.", "You can withdraw your consent at any time, and complain to us and then to the Data Protection Board of India."],
  hi: ["हम वही जानकारी लेते हैं जो आपका अकाउंट चलाने के लिए चाहिए: नाम, ईमेल, आपके डिज़ाइन और, अगर आप कुछ ख़रीदें, तो पेमेंट का रिकॉर्ड।", "हम आपका डेटा नहीं बेचते और कोई विज्ञापन नहीं दिखाते।", "विज़िट के आँकड़े सिर्फ़ आपकी अनुमति से चलते हैं।", "आप Settings में ख़ुद अपना डेटा डाउनलोड कर सकते हैं, ठीक कर सकते हैं या अकाउंट डिलीट कर सकते हैं।", "आप कभी भी सहमति वापस ले सकते हैं, और हमसे तथा उसके बाद भारत के डेटा संरक्षण बोर्ड से शिकायत कर सकते हैं।"],
};

export default async function PrivacyPage() {
  const hiFirst = (await getLocale()) === "hi";
  const short = (lang: "en" | "hi") => <ul lang={lang}>{SHORT[lang].map((s) => <li key={s}>{s}</li>)}</ul>;
  return (
    <LegalPage title="Privacy Policy" updated={LEGAL_UPDATED} path="/privacy">
      <p>
        This is the privacy notice of Kalavix (kalavix.in), run by {COMPANY.name}, India (“Kalavix”, “we”). For your personal data we are the <b>Data Fiduciary</b> and you are the <b>Data Principal</b>
        {" "}under the Digital Personal Data Protection Act, 2023 (“DPDP Act”) and the Digital Personal Data Protection Rules, 2025.
      </p>

      <section>
        <h2>In short</h2>
        {short(hiFirst ? "hi" : "en")}
        <details className="mt-3 rounded-2xl border border-line bg-white p-4">
          <summary className="cursor-pointer font-semibold" lang={hiFirst ? "en" : "hi"}>{hiFirst ? "Read in English" : "हिंदी में पढ़ें"}</summary>
          <div className="mt-2">{short(hiFirst ? "en" : "hi")}</div>
        </details>
      </section>

      <section>
        <h2>What we collect and why</h2>
        <p>Each kind of data is used only for the purpose next to it.</p>
        <LegalTable
          head={["Data", "Why we need it", "Required"]}
          rows={[
            ["Name, email, password (kept only as a one-way code)", "To make your account, log you in, reset your password and send account emails", "Yes, to have an account"],
            ["Name and email from Google, and whether Google has verified the email", "To log you in with “Continue with Google”. We never get your Google password", "Only if you use Google sign-in"],
            ["Phone, company and job role in your profile", "To fill in your profile", "No"],
            ["Designs, uploaded pictures, brand kit (business name, logo, phone, address, social names)", "To save, show and export your designs and fill in your business details", "Only what you add"],
            ["Payment records: plan or credits, amount, date, Razorpay reference", "To give you what you bought, help with problems and make refunds", "Only if you buy"],
            ["State, and if you give them company name, address and GSTIN", "To make a correct tax invoice", "State: if you buy. The rest: no"],
            ["Creators: creator name, portfolio, short text, UPI ID, PAN, earnings", "To review your designs, pay you and follow tax rules", "Only in the creator program"],
            ["Invites: your code, how often your link was opened, who joined with it and the steps they finished", "To count invites and give both people their rewards. The person who invited you sees only the first letter of your name, the dates, the steps you finished and your plan", "Yes, if you join with an invite or share your link"],
            ["Affiliate partners and ambassadors: name, phone, page, state and district, UPI ID or bank account, PAN, commission", "To check your application, pay you and follow tax rules. Payout details are stored encrypted", "Only in these programmes"],
            ["Signs that two accounts belong to one person: one-way codes of the internet address, of a random number in your browser and, for invited people and those who invite them, of the UPI ID and phone number used to pay", "To stop fake accounts and people inviting themselves. Nobody is blocked by a computer alone: a person decides", "Yes"],
            ["Log-ins, downloads and templates used", "To run credits, give support and stop misuse", "Yes"],
            ["Internet address (IP) and browser type", "To keep the site safe: limit wrong passwords, fake accounts and attacks", "Yes"],
            ["Visit statistics (Google Analytics)", "To see which pages are useful", "No, only if you allow it"],
            ["Emails and requests you send us", "To answer you", "Only if you write"],
          ]}
        />
        <p className="mt-4">Razorpay handles your payment. We never store the card, UPI or bank details you pay with. For the check against fake invites we read the UPI ID and phone number of a payment once and keep only one-way codes of them.</p>
      </section>

      <section>
        <h2>Your consent</h2>
        <p>We ask for your consent when you sign up and, separately, for visit statistics. The box is never ticked for you, and we save the date and the version of this notice. Some uses don’t rest on consent because the law asks for them, such as keeping tax records or answering a lawful order.</p>
        <p className="mt-3"><b>Withdrawing is as easy as giving it:</b></p>
        <ul>
          <li>Visit statistics: <Link href="/cookie-policy#your-choice">change your cookie choice</Link>.</li>
          <li>Your account: <Link href="/dashboard/settings">Settings → Delete my account</Link>.</li>
          <li>Anything else: send a request in <Link href="/dashboard/settings#privacy">Settings → Your privacy</Link>, or write to <Contact />.</li>
        </ul>
        <p className="mt-3">What was done before you withdrew stays lawful. Without the data an account needs, we can’t keep the account open.</p>
      </section>

      <section>
        <h2>Who gets your data</h2>
        <p>We do <b>not</b> sell your personal data or use it for advertising. These services get only what they need for their part:</p>
        <LegalTable
          head={["Who", "What for"]}
          rows={[
            ["Hostinger (hosting and email)", "Stores the website, its database and our mailbox"],
            ["Razorpay", "Takes payments and makes refunds"],
            ["Google", "Google sign-in, if you use it. Google Analytics, if you allow it. Google Fonts in the editor, which shows Google your internet address. Google Input Tools for Hindi typing, which gets the words you type while it is on, without your name"],
            ["Photo libraries (Openverse, Wikimedia Commons, Pixabay, Pexels, Unsplash)", "Get the search words. Their small preview pictures load straight from them, so they can see your internet address"],
            ["AI services", "Only when such a feature is offered and you use it: the text you choose. Photo backgrounds are removed on our own server"],
            ["Our bank or UPI app, accountant and the tax department", "Payouts and tax, for creators, affiliate partners and ambassadors who are paid"],
            ["Courts, police and other authorities", "Only when the law requires it"],
          ]}
        />
        <p className="mt-4">If you share a design by link, anyone with the link can see the design and your first name. You can turn the link off in the editor.</p>
        <p className="mt-3">Some of these services handle data outside India. The DPDP Act allows this, except for countries the Government of India restricts, and we will follow such restrictions.</p>
      </section>

      <section>
        <h2>Google sign-in</h2>
        <p>When you use “Continue with Google”, Kalavix only requests your basic profile (name and email address) to create or sign in to your Kalavix account. This information is not shared with third parties and not used for advertising. Kalavix’s use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.</p>
      </section>

      <section id="cookies">
        <h2>Cookies</h2>
        <p>We use a few necessary cookies, and Google Analytics cookies only if you allow them. The <Link href="/cookie-policy">Cookie Policy</Link> lists each one and lets you change your choice.</p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <LegalTable
          head={["Data", "Kept for"]}
          rows={[
            ["Account, designs, uploads, brand kits", "Until you delete them or your account"],
            ["Designs in the Trash", "30 days, then removed for good"],
            ["Sign-ups that were never finished", "About a day after the code runs out"],
            ["Payments, invoices and credit history", "As long as tax and company law requires (usually 8 years), without your name and email once you delete your account. Invoices made out to a company with a GSTIN keep its name and address"],
            ["Creator PAN, UPI ID and payouts", "As long as tax law requires, if you were paid"],
            ["Invites and rewards", "As long as your account exists. After you delete it, the invite stays in the counts without your name and email"],
            ["Openings of invite links", "Counted per day with a code that changes daily, so nobody can be followed with it"],
            ["Signs against fake accounts", "180 days after they were last seen, or until you delete your account"],
            ["Partner PAN, UPI ID or bank account and payouts", "As long as tax law requires, if you were paid. Otherwise until you delete your account"],
            ["Activity and security records", "At least one year where the law requires it; after you delete your account, without your name and email"],
            ["Emails you sent us", "As long as needed to answer you and to show how a request was handled"],
          ]}
        />
        <p className="mt-4">When you delete your account, your designs, uploads, brand kits and profile are removed straight away. Templates of yours that are already live stay on Kalavix without your name. We also keep a one-way code made from your email, only so that free welcome credits are given once; your email can’t be read back from it. Copies can stay in our backups until those are replaced.</p>
      </section>

      <section>
        <h2>Your rights</h2>
        <p>Under the DPDP Act you can:</p>
        <ul>
          <li><b>See your data</b> and learn who it was shared with. <Link href="/dashboard/settings#privacy">Download it</Link> in Settings, or ask us.</li>
          <li><b>Correct, complete or update it.</b> Most of it you can change yourself in Settings.</li>
          <li><b>Erase it</b>, unless the law requires us to keep it.</li>
          <li><b>Withdraw your consent</b> at any time.</li>
          <li><b>Name someone</b> who can use these rights for you if you die or can’t act yourself.</li>
          <li><b>Complain</b> and get an answer.</li>
        </ul>
        <p className="mt-3">Log in and open <Link href="/dashboard/settings#privacy">Settings → Your privacy</Link>, or write to <Contact /> from the email address of your account, so we know it is you. It is free. We answer within {REPLY_DAYS} days, and never later than the 90 days the law allows for complaints.</p>
        <p className="mt-3">Please give true details, don’t pretend to be someone else, and don’t send false complaints: the Act asks this of everyone.</p>
      </section>

      <section id="grievance">
        <h2>Complaints and contact</h2>
        <p>For any question or complaint about your personal data, contact:</p>
        <OfficerCard />
        <p className="mt-4">If our answer doesn’t solve it, you can complain to the <b>Data Protection Board of India</b>, through the website or app the Board provides. The law asks you to give us the chance to solve it first.</p>
      </section>

      <section>
        <h2>Security</h2>
        <p>Connections use HTTPS, passwords are stored only as one-way codes, and only authorised people can open our systems. No service is completely safe, so use a strong password and keep it private.</p>
        <p className="mt-3">If a personal data breach affects you, we will tell you without delay what happened, what it may mean for you, what we are doing and what you can do. We will also inform the Data Protection Board of India as the law requires.</p>
      </section>

      <section>
        <h2>Children</h2>
        <p>Kalavix accounts are only for people who are 18 or older. We don’t knowingly collect the personal data of children, follow what they do, or aim advertising at them. If you think a child has made an account, write to <Contact /> and we will delete it. If you put a child’s photo or name in a design, such as a birthday invitation, please do so only as the parent or guardian, or with their permission.</p>
      </section>

      <section>
        <h2>Changes to this policy</h2>
        <p>When we change this policy, we change the date at the top. If we want to use your data for something new, we will tell you first and ask for your consent where it is needed.</p>
      </section>
    </LegalPage>
  );
}
