import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/business";
import { Contact, LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_UPDATED } from "@/lib/privacy";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Disclaimer", description: "What to check before you use Kalavix templates, festival dates, photos and sample texts.", path: "/disclaimer" });
export const dynamic = "force-dynamic";

export default function DisclaimerPage() {
  return (
    <LegalPage title="Disclaimer" updated={LEGAL_UPDATED} path="/disclaimer">
      <p>Kalavix (kalavix.in) is a design tool run by {COMPANY.name}. We take care with what we publish, but please check the points below before you use a design. This page goes together with our <Link href="/terms">Terms & Conditions</Link>.</p>

      <section>
        <h2>Sample text in templates</h2>
        <p>Names, phone numbers, prices, discounts, dates and claims in our templates are examples. Replace them with your own true details. You are responsible for what your finished design says, including offers, prices and claims about health, money, jobs, property or education, and for any approval your trade needs.</p>
      </section>

      <section>
        <h2>Festival dates</h2>
        <p>Dates in the festival calendar are for guidance. Festivals that follow the moon or a local calendar can fall on another day in your region; many of these are marked “tentative”. Please check with a local or official source before you print or announce a date.</p>
      </section>

      <section>
        <h2>No professional advice</h2>
        <p>Nothing on Kalavix is legal, tax, financial, medical or other professional advice. Ask a qualified person before you rely on it.</p>
      </section>

      <section>
        <h2>Designs made by users</h2>
        <p>Users make and share their own designs. Those show the views of the people who made them, not ours. If a shared design breaks the law or your rights, tell us at <Contact /> with its link.</p>
      </section>

      <section>
        <h2>Photos, fonts and icons</h2>
        <p>Photos from free libraries come with the licence stated there, and some ask you to name the photographer. A licence for a photo may not cover people, brands or places seen in it, so take extra care when you use it in advertising. Follow the licence that is shown with the photo.</p>
      </section>

      <section>
        <h2>National symbols, leaders and religious pictures</h2>
        <p>Indian law sets rules for the national flag, the State Emblem and some names and pictures. Please use them, and religious pictures, with respect and within the law, above all in advertising.</p>
      </section>

      <section>
        <h2>Names of other companies</h2>
        <p>WhatsApp, Instagram, Facebook, YouTube, Google and other names and logos belong to their owners. We use them only to say what a size or feature is for. Kalavix is not linked to, or approved by, these companies.</p>
      </section>

      <section>
        <h2>Links to other websites</h2>
        <p>We are not responsible for what other websites show or how they handle your data.</p>
      </section>

      <section>
        <h2>Colours, print and results</h2>
        <p>Colours can look different on another screen or in print, so make a test print before a large order. We don’t promise that a design will bring more customers, sales or followers, or that a creator will earn a certain amount.</p>
      </section>

      <section>
        <h2>Availability and liability</h2>
        <p>The site can have mistakes or be unavailable at times. Our responsibility for losses is described in the <Link href="/terms#limitation-of-liability">Terms & Conditions</Link>. Nothing here takes away rights that the law gives you as a consumer.</p>
      </section>

      <section>
        <h2>Tell us about a mistake</h2>
        <p>Found something wrong? Write to <Contact /> and we will check it.</p>
      </section>
    </LegalPage>
  );
}
