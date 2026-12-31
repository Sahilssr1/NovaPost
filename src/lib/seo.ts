import type { Metadata } from "next";
import { appUrl } from "./site-url";
import { COMPANY, businessInfo, socialLinks } from "./business";

/** The picture for link previews (app/opengraph-image.tsx). A page with its own `openGraph` doesn't inherit it, so it is named here. */
const PREVIEW = { url: "/opengraph-image", width: 1200, height: 630, alt: "Kalavix: festival posts, shop offers and invites in minutes" };

/**
 * Metadata of a public page: title, description, its one official address (canonical) and the link preview.
 * `path` starts with "/" and carries only the query that makes it a page of its own.
 */
export function pageMeta({ title, description, path, index = true, fullTitle, image }: { title: string; description: string; path: string; index?: boolean; fullTitle?: boolean; image?: { url: string; width: number; height: number; alt: string } }): Metadata {
  const shown = fullTitle ? title : `${title} · Kalavix`;
  const images = [image ?? PREVIEW];
  return {
    title: fullTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: { type: "website", siteName: "Kalavix", locale: "en_IN", url: path, title: shown, description, images },
    twitter: { card: "summary_large_image", title: shown, description, images: images.map((i) => i.url) },
  };
}

/** The code from GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION. The whole <meta> tag may be pasted there too. */
export function verificationCode(key: string): string | undefined {
  const v = process.env[key]?.trim() ?? "";
  return (/content=["']?([\w-]+)/.exec(v)?.[1] ?? v.replace(/^google-site-verification=/, "")).match(/^[\w-]{10,100}$/)?.[0];
}

/* ---------- structured data (schema.org) ---------- */

type Json = Record<string, unknown>;
const abs = (path: string) => (/^https?:/.test(path) ? path : `${appUrl()}${path}`);
const ORG = () => ({ "@id": `${appUrl()}/#organization` });

/** Who runs the site, and the site itself. On every public page. */
export function siteSchema(): Json {
  const biz = businessInfo();
  const social = socialLinks().map((s) => s.href);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        ...ORG(),
        name: "Kalavix",
        legalName: COMPANY.name,
        url: abs("/"),
        logo: { "@type": "ImageObject", url: abs("/app-icon/512"), width: 512, height: 512 },
        description: "Kalavix is an Indian online design tool for festival wishes, business posters, offers, invitations and reels, in Hindi and English.",
        address: { "@type": "PostalAddress", addressLocality: "Patna", addressRegion: "Bihar", addressCountry: "IN" },
        areaServed: "IN",
        ...(biz.email && { email: biz.email, contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: biz.email, availableLanguage: ["en", "hi"], areaServed: "IN" } }),
        ...(social.length && { sameAs: social }),
      },
      {
        "@type": "WebSite",
        "@id": `${appUrl()}/#website`,
        name: "Kalavix",
        url: abs("/"),
        inLanguage: ["en-IN", "hi-IN"],
        publisher: ORG(),
        potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${appUrl()}/templates?q={search_term_string}` }, "query-input": "required name=search_term_string" },
      },
    ],
  };
}

/** The design tool as a product, with real prices only (never ratings: there are none to show). */
export const appSchema = (offers: { name: string; pricePaise: number; path?: string }[]): Json => ({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  "@id": `${appUrl()}/#app`,
  name: "Kalavix",
  url: abs("/"),
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (web browser)",
  browserRequirements: "Requires JavaScript",
  inLanguage: ["en-IN", "hi-IN"],
  publisher: ORG(),
  featureList: ["Festival greeting templates", "Business posters and offers", "Hindi typing and Hindi templates", "Brand kit with logo and contact details", "PNG, JPG, PDF and MP4 downloads"],
  offers: offers.map((o) => ({ "@type": "Offer", name: o.name, price: (o.pricePaise / 100).toFixed(2), priceCurrency: "INR", url: abs(o.path ?? "/pricing") })),
});

export type Crumb = { name: string; path: string };
export const breadcrumbSchema = (crumbs: Crumb[]): Json => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: abs(c.path) })),
});

export type Question = { q: string; a: string };
export const faqSchema = (items: Question[]): Json => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export const collectionSchema = (c: { name: string; description: string; path: string; items: { id: string; title: string }[] }): Json => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: c.name,
  description: c.description,
  url: abs(c.path),
  isPartOf: { "@id": `${appUrl()}/#website` },
  mainEntity: { "@type": "ItemList", numberOfItems: c.items.length, itemListElement: c.items.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.title, url: abs(`/templates/${t.id}`) })) },
});

export const templateSchema = (t: { id: string; title: string; description: string; image: string; width: number; height: number; language: string; creator?: string | null; published?: Date | null; updated: Date }): Json => ({
  "@context": "https://schema.org",
  "@type": "ImageObject",
  name: t.title,
  description: t.description,
  contentUrl: abs(t.image),
  url: abs(`/templates/${t.id}`),
  inLanguage: t.language,
  ...(t.published && { datePublished: t.published.toISOString() }),
  dateModified: t.updated.toISOString(),
  creator: t.creator ? { "@type": "Person", name: t.creator } : ORG(),
  creditText: t.creator ? `${t.creator} / Kalavix` : "Kalavix",
  copyrightNotice: t.creator ?? "Kalavix",
  license: abs("/terms#templates-and-images"),
  acquireLicensePage: abs(`/templates/${t.id}`),
});
