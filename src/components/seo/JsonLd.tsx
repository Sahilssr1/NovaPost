import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { breadcrumbSchema, type Crumb } from "@/lib/seo";

/** Facts about the page for search engines and AI assistants. "<" is escaped so no text can close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** "Home › Festivals › Diwali", for people and for search results. The last one is the open page. */
export function Breadcrumbs({ crumbs, locale = "en" }: { crumbs: Crumb[]; locale?: "en" | "hi" }) {
  const all = [{ name: locale === "hi" ? "होम" : "Home", path: "/" }, ...crumbs];
  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1 text-sm font-medium text-muted">
          {all.map((c, i) => (
            <li key={c.path} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />}
              {i === all.length - 1 ? <span aria-current="page" className="text-ink">{c.name}</span> : <Link href={c.path} className="hover:text-ink hover:underline">{c.name}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbSchema(all)} />
    </>
  );
}
