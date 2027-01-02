import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { Contact, LegalPage, businessInfo } from "@/components/legal/LegalPage";

export const metadata: Metadata = pageMeta({ title: "Refund & Cancellation Policy", description: "How refunds, cancellations and credits work on Kalavix, and how to ask for a refund.", path: "/refund-policy" });
export const dynamic = "force-dynamic";

export default function RefundPolicyPage() {
  const biz = businessInfo();
  return (
    <LegalPage title="Refund & Cancellation Policy" updated="31 December 2026" path="/refund-policy">
      <p>
        This policy explains how payments, cancellations and refunds work for memberships and credit recharges on Kalavix (kalavix.in){biz.name ? `, operated by ${biz.name}` : ""}. Prices are shown on the{" "}
        <Link href="/pricing">Pricing</Link> page. Kalavix sells digital services only; nothing is shipped.
      </p>

      <section>
        <h2>Credit recharges</h2>
        <ul>
          <li>Credit packs are a one-time payment. The credits are added to your account straight after payment and never expire.</li>
          <li>Credits are used only for downloads and for removing photo backgrounds, have no cash value, and can’t be transferred to another account.</li>
          <li>Unused credits from a recharge can be refunded if you ask within 7 days of buying them. Credits that have already been used are not refundable.</li>
        </ul>
      </section>

      <section>
        <h2>Memberships</h2>
        <ul>
          <li>Memberships (Lite, Plus, Pro and Premium) are paid monthly or yearly, in advance.</li>
          <li>You can cancel anytime. Your membership stays active until the end of the period you paid for and is not renewed after that.</li>
          <li>If you haven’t used any of the membership’s monthly credits, you can ask for a full refund within 7 days of paying. After credits have been used, or after 7 days, the payment is not refundable.</li>
          <li>Monthly credits reset every month and don’t carry over; they aren’t refunded when the period ends.</li>
        </ul>
      </section>

      <section>
        <h2>Failed, duplicate or wrong payments</h2>
        <ul>
          <li>If money was deducted but the payment failed, Razorpay or your bank usually returns it automatically within 5–7 working days.</li>
          <li>If you were charged twice for the same thing, or charged without receiving credits or a membership, contact us and we’ll fix it or refund the extra amount in full.</li>
        </ul>
      </section>

      <section>
        <h2>Refunds and invite rewards</h2>
        <p>If a payment that brought an invite reward or a commission is refunded, that reward or commission is taken back as far as it wasn’t used. Credits and plan days from invites are free, so they can’t be refunded or paid out in money.</p>
      </section>

      <section>
        <h2>How to ask for a refund</h2>
        <p>
          Email <Contact /> from the email address of your Kalavix account, with the date and amount of the payment (or the Razorpay payment ID shown in <Link href="/dashboard/subscription">Dashboard → Subscription</Link>). We reply within 2 working days. Approved refunds go back to the original payment method within 5–7 working days, depending on your bank.
        </p>
      </section>

      <section>
        <h2>Questions</h2>
        <p>
          See our <Link href="/terms">Terms & Conditions</Link> or <Link href="/contact">contact us</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
