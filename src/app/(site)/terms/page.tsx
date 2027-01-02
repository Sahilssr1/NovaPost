import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage, OfficerCard } from "@/components/legal/LegalPage";
import { COMPANY } from "@/lib/business";
import { LEGAL_UPDATED } from "@/lib/privacy";
import { pageMeta } from "@/lib/seo";
import { getCreatorConfig } from "@/lib/creators";
import { getReferralConfig } from "@/lib/referral/config";
import { rupees } from "@/lib/creator-rules";

export const metadata: Metadata = pageMeta({ title: "Terms & Conditions", description: "The rules for using Kalavix: accounts, your designs, templates, payments, the creator program, complaints and the law that applies.", path: "/terms" });
export const dynamic = "force-dynamic"; // the creator rates can change in Admin

export default async function TermsPage() {
  const [cfg, ref] = await Promise.all([getCreatorConfig(), getReferralConfig()]);
  return (
    <LegalPage title="Terms & Conditions" updated={LEGAL_UPDATED} path="/terms">
      <p>These terms are an agreement between you and {COMPANY.name}, India (“Kalavix”, “we”), and apply to your use of kalavix.in. By creating an account or using the website, you agree to them. Please also read our <Link href="/privacy">Privacy Policy</Link>, <Link href="/cookie-policy">Cookie Policy</Link>, <Link href="/refund-policy">Refund & Cancellation Policy</Link> and <Link href="/disclaimer">Disclaimer</Link>.</p>

      <section>
        <h2>Who can use Kalavix</h2>
        <p>You must be 18 or older and able to enter into a contract under Indian law to have an account. If you use Kalavix for a business, you confirm that you may accept these terms for it.</p>
      </section>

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
        </ul>
      </section>

      <section>
        <h2>What is not allowed</h2>
        <p>Don’t use Kalavix to make, upload or share anything that:</p>
        <ul>
          <li>breaks the law, or harms the unity, security or public order of India;</li>
          <li>is obscene or sexually explicit, or harms children;</li>
          <li>spreads hate, threatens, harasses or insults people for their religion, caste, gender or any other reason;</li>
          <li>belongs to someone else, or breaks a copyright, trademark or privacy right;</li>
          <li>deceives people: fake offers, false news, pretending to be another person or business, or pictures changed to mislead;</li>
          <li>contains a virus, or tries to break into, overload or copy the website with scripts.</li>
        </ul>
        <p className="mt-3">We may remove such content, stop its link and close the account. We may also inform the authorities where the law requires it.</p>
      </section>

      <section>
        <h2>Templates and images</h2>
        <p>Kalavix templates may be used in your designs for personal and business purposes, including printed material and social media. You may not resell or redistribute the templates themselves (for example as your own template pack). Photos from free libraries keep their own licences, which are shown with each photo.</p>
      </section>

      <section>
        <h2>Plans and payments</h2>
        <ul>
          <li>Kalavix has a free plan and paid plans. Prices and limits are shown on the <Link href="/pricing">Pricing</Link> page in Indian rupees and include GST. You get a tax invoice for each payment.</li>
          <li>Payments are processed by Razorpay. A paid plan runs for the period you bought (monthly or yearly). It does not renew by itself, and nothing is charged automatically.</li>
          <li>Refunds and cancellations follow our <Link href="/refund-policy">Refund & Cancellation Policy</Link>. For a payment problem, contact us at <Contact />.</li>
          <li>Credits are used for downloads and for removing photo backgrounds, have no cash value and can’t be transferred. The free welcome credits are given once per person: another address of the same mailbox, such as name+shop@gmail.com, doesn’t get them again.</li>
          <li>We may change prices in future; changes won’t affect a period you have already paid for.</li>
        </ul>
      </section>

      <section id="creators" className="scroll-mt-24">
        <h2>Creator program</h2>
        <p>These extra terms apply if you apply to become a Kalavix creator and send us designs.</p>
        <ul>
          <li><b>Your work.</b> Send only designs you made yourself from a blank page, with photos, fonts and logos you are allowed to use for business. If someone shows us that a design copies their work, we may remove it and cancel its unpaid earnings.</li>
          <li><b>Permission.</b> You keep the ownership of your designs. You allow Kalavix to show, edit, translate, resize and offer them as templates, and allow our users to use them in their own designs. This continues for templates that are already live if you leave the program or delete your account, so that customers’ designs keep working.</li>
          <li><b>Review.</b> We decide which designs go live, their tier, and when to take one down.</li>
          <li><b>Earnings.</b> You earn when a customer who has paid Kalavix downloads your template using credits: the amount for its tier on the <Link href="/creators">creators page</Link>, but never more than {cfg.sharePercent}% of what that customer paid for the credits used. Free credits count as ₹0. Each customer counts once per template. Your own downloads don’t count.</li>
          <li><b>Hold and refunds.</b> Earnings are held for {cfg.holdDays} days. If the customer’s payment is refunded, or the downloads were made to create false earnings, we cancel the earnings that are not paid out yet.</li>
          <li><b>Payouts.</b> We pay monthly to your UPI ID once at least {rupees(cfg.minPayoutPaise)} is ready. You are responsible for giving the right UPI ID and PAN. We hold back tax where Indian law requires it, and you are responsible for your own taxes.</li>
          <li><b>Changes.</b> We may change the rates or end the program. New rates apply to later downloads only. We pay what you had already earned under these terms.</li>
          <li><b>Pausing.</b> We may pause creator accounts that break these rules.</li>
        </ul>
      </section>

      <section id="referral" className="scroll-mt-24">
        <h2>Refer &amp; Earn, affiliate partners and ambassadors</h2>
        <p>These extra terms apply when you share an invite link or join a partner programme. The current rewards and rates are on the <Link href="/partners">programmes page</Link>.</p>
        <ul>
          <li><b>When an invite counts.</b> The new person signs up with your link or code, has a checked email address, makes a first payment of at least {rupees(ref.refer.minPaymentPaise)} and makes a first design. Only signing up brings no reward. The first link or code saved at sign-up counts and can’t be changed later.</li>
          <li><b>Rewards.</b> Reward credits and free plan days have no cash value and can’t be transferred.{ref.refer.creditExpiryDays ? ` Reward credits run out ${ref.refer.creditExpiryDays} days after you get them.` : ""} Each milestone is rewarded once.</li>
          <li><b>Affiliate partners and ambassadors.</b> You can take part after we accept your application. You are independent and not an employee or agent of Kalavix, and you can’t make promises in our name.</li>
          <li><b>Commission.</b> You earn a share of {ref.commission.exGst ? "the plan price without GST" : "the plan price"} for {ref.commission.renewalMonths ? `plans a customer buys within ${ref.commission.renewalMonths} months of joining` : "the first plan a customer buys"}. Credit packs don’t count. {ref.affiliate.levelPolicy === "ALL" ? "When an affiliate partner reaches a higher level, its rate counts for earlier sales too." : "When an affiliate partner reaches a higher level, its rate counts for new sales only."} An ambassador’s incentive is paid when the agreed monthly target is reached.</li>
          <li><b>Waiting time and refunds.</b> Commission is pending for {ref.commission.holdDays} days. If a payment is refunded, disputed with the bank or cancelled, we take back the commission and the unused rewards for it. If the commission was already paid to you, it is taken off your next commission.</li>
          <li><b>Withdrawals.</b> You can ask for a payout from {rupees(ref.payout.minPaise)}. You are responsible for giving the right payout details and PAN. We hold back tax where Indian law requires it, and you are responsible for your own taxes.</li>
          <li><b>Fair play.</b> No invites to yourself or your own other accounts, no fake accounts or payments, no spam, no advertising with the Kalavix name as a search word, no false claims. Tell people that you earn from your link, as Indian advertising rules ask. We may hold rewards while we check something unusual, and take them back when these rules were broken. A person decides about this, and you can ask us to look again.</li>
          <li><b>Changes.</b> We may change rewards and rates, or end a programme. Changes count for later sign-ups and sales only. We pay what you had already earned under these terms.</li>
        </ul>
      </section>

      <section>
        <h2>Service availability</h2>
        <p>We work to keep Kalavix running smoothly, but it is provided “as is” and may occasionally be unavailable or change. Please keep copies of important designs by downloading them.</p>
      </section>

      <section>
        <h2>Our name and website</h2>
        <p>The Kalavix name, logo, website and software belong to {COMPANY.name}. Using Kalavix doesn’t give you rights to them, apart from using the website under these terms.</p>
      </section>

      <section>
        <h2>Limitation of liability</h2>
        <p>To the extent allowed by law, Kalavix is not liable for indirect or consequential losses, and our total liability is limited to the amount you paid us in the 12 months before the claim. Nothing in these terms takes away rights that can’t be limited by law, such as your rights under the Consumer Protection Act, 2019.</p>
        <p className="mt-3">If someone makes a claim against us because your content or your use of Kalavix broke the law or these terms, you agree to cover the reasonable costs that causes us.</p>
      </section>

      <section>
        <h2>Ending your use</h2>
        <p>You can stop using Kalavix at any time and delete your account in <Link href="/dashboard/settings">Settings</Link>. We may end or suspend access for serious or repeated breaches of these terms.</p>
      </section>

      <section id="complaints">
        <h2>Complaints and copyright</h2>
        <p>If content on Kalavix breaks the law or your rights, or you have a complaint about our service, write to our Grievance Officer with the link, what is wrong and how to reach you. We confirm complaints about content within 24 hours and other complaints within 48 hours, and deal with them within the time the law sets, at most one month.</p>
        <OfficerCard />
      </section>

      <section>
        <h2>Law and courts</h2>
        <p>These terms are governed by the laws of India. Please write to us first, so we can try to solve a problem together. If that fails, the courts in Patna, Bihar decide. As a consumer you can also go to the consumer commission where you live.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>We may update these terms and will change the date above when we do. If a change is important, we will tell you on the website or by email before it applies. If one part of these terms turns out not to be valid, the rest still applies. Questions: <Contact />.</p>
      </section>
    </LegalPage>
  );
}
