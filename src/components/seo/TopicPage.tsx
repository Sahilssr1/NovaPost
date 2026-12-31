import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { getT } from "@/lib/locale";
import { getCreditConfig } from "@/lib/credits";
import { getFormat } from "@/lib/design/formats";
import { collectionSchema, faqSchema, type Crumb, type Question } from "@/lib/seo";
import type { TemplateCardData } from "@/lib/templates";
import { TemplateGrid } from "@/components/templates/TemplateCard";
import { Breadcrumbs, JsonLd } from "./JsonLd";

type Props = Awaited<ReturnType<typeof getT>> & {
  /** what the page is about, in the reader's language: "Diwali", "Restaurants" */
  topic: string;
  path: string;
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  /** the answer in one or two sentences, first on the page */
  lead: string;
  items: TemplateCardData[];
  total: number;
  /** the same templates in the library, with search and filters */
  allHref: string;
  questions?: Question[];
  related: { title: string; links: { label: string; href: string }[] };
};

/** A page about one festival, business or category: a direct answer, the designs, how to use them, and questions. */
export async function TopicPage({ locale, t, topic, path, crumbs, eyebrow, title, lead, items, total, allHref, questions = [], related }: Props) {
  const hi = locale === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  const prices = await getCreditConfig();
  const sizes = [...new Set(items.map((i) => i.format))].map(getFormat).filter((f) => !!f).map((f) => (hi ? f.nameHi : f.name));
  const hasHindi = items.some((i) => i.languageCode === "hi");
  const faq: Question[] = [
    ...questions,
    {
      q: L(`How do I make a ${topic} post with my shop name and logo?`, `अपनी दुकान के नाम और लोगो के साथ ${topic} पोस्ट कैसे बनाएँ?`),
      a: L("Open a design on this page, change the words and photo, and press “Add your business details”. Kalavix fills in your name, logo and phone number from your brand kit. Then download it or share it on WhatsApp.", "इस पेज से कोई डिज़ाइन खोलें, शब्द और फ़ोटो बदलें और “Add your business details” दबाएँ। Kalavix आपके ब्रांड किट से नाम, लोगो और फ़ोन नंबर भर देता है। फिर डाउनलोड करें या WhatsApp पर शेयर करें।"),
    },
    {
      q: L(`Are the ${topic} templates free?`, `क्या ${topic} टेम्पलेट फ़्री हैं?`),
      a: L(`Designing and saving are free. A download uses credits, starting at ${prices.standard} credit${prices.standard === 1 ? "" : "s"} for a standard PNG, JPG or PDF, and every new account gets ${prices.signupBonus} free credits.`, `डिज़ाइन बनाना और सेव करना फ़्री है। डाउनलोड पर क्रेडिट लगते हैं: स्टैंडर्ड PNG, JPG या PDF के लिए ${prices.standard} क्रेडिट से शुरू। हर नए अकाउंट को ${prices.signupBonus} फ़्री क्रेडिट मिलते हैं।`),
    },
    ...(sizes.length ? [{ q: L("Which sizes can I download?", "कौन-कौन से साइज़ मिलते हैं?"), a: L(`The designs here come as ${sizes.join(", ")}. With Resize in the editor you can change a design to another size.`, `यहाँ के डिज़ाइन इन साइज़ में हैं: ${sizes.join(", ")}। एडिटर में Resize से साइज़ बदल सकते हैं।`) }] : []),
    ...(hasHindi ? [{ q: L(`Are there ${topic} designs in Hindi?`, `क्या ${topic} के डिज़ाइन हिंदी में हैं?`), a: L("Yes. Some designs on this page are already in Hindi, and you can type Hindi in any design with English letters: “shubh” becomes “शुभ”.", "हाँ। इस पेज के कुछ डिज़ाइन पहले से हिंदी में हैं, और किसी भी डिज़ाइन में अंग्रेज़ी अक्षरों से हिंदी लिख सकते हैं: “shubh” लिखने पर “शुभ” बनता है।") }] : []),
  ];
  const steps = hi
    ? ["ऊपर से एक डिज़ाइन चुनें।", "शब्द, रंग और फ़ोटो बदलें और अपना लोगो व नंबर जोड़ें।", "PNG, JPG, PDF या वीडियो डाउनलोड करें, या सीधे शेयर करें।"]
    : ["Pick a design above.", "Change the words, colours and photo, and add your logo and number.", "Download it as PNG, JPG, PDF or video, or share it straight away."];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-8 sm:px-6">
      <Breadcrumbs crumbs={crumbs} locale={locale} />
      <JsonLd data={collectionSchema({ name: title, description: lead, path, items })} />
      <JsonLd data={faqSchema(faq)} />

      <header className="mt-6">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">{eyebrow}</p>
        <h1 className="mt-2 max-w-4xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl [text-wrap:balance]">{title}</h1>
        <p className="mt-3 max-w-3xl text-lg text-muted [text-wrap:pretty]">{lead}</p>
      </header>

      <section aria-label={L("Designs", "डिज़ाइन")} className="mt-8">
        {items.length ? (
          <TemplateGrid items={items} labels={{ use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") }} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" />
        ) : (
          <p className="rounded-3xl border border-line bg-white p-8 text-center text-muted">{L("Designs for this are being made. Until then, start from any other template.", "इसके डिज़ाइन बन रहे हैं। तब तक किसी और टेम्पलेट से शुरू करें।")}</p>
        )}
        <Link href={items.length ? allHref : "/templates"} className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-brand-deep">
          {total > items.length ? L(`See all ${total} with filters`, `सभी ${total} फ़िल्टर के साथ देखें`) : L("Search and filter templates", "टेम्पलेट खोजें और फ़िल्टर करें")} <ArrowRight className="size-5" />
        </Link>
      </section>

      <section className="mt-16">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">{L("How to make your post", "अपनी पोस्ट कैसे बनाएँ")}</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s} className="flex gap-4 rounded-3xl border border-line bg-white p-5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand">{i + 1}</span>
              <span className="pt-1">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 max-w-4xl">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">{L("Questions and answers", "सवाल और जवाब")}</h2>
        <dl className="mt-5 divide-y divide-line rounded-3xl border border-line bg-white">
          {faq.map((f) => (
            <div key={f.q} className="p-5 sm:p-6">
              <dt className="font-bold">{f.q}</dt>
              <dd className="mt-2 leading-7 text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {related.links.length > 0 && (
        <nav aria-label={related.title} className="mt-16">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">{related.title}</h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {related.links.map((l) => (
              <li key={l.href}><Link href={l.href} className="inline-flex min-h-10 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-brand hover:text-brand">{l.label}</Link></li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
