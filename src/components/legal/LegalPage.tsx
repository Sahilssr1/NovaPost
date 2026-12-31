import { Children, cloneElement, isValidElement, type ReactElement } from "react";
import Link from "next/link";
import { COMPANY, businessInfo, grievanceOfficer, supportEmail } from "@/lib/business";
import { Breadcrumbs } from "@/components/seo/JsonLd";
export { businessInfo, supportEmail };

/** All policy pages, for the row at the top of each one and the footer. [English, Hindi, address] */
export const LEGAL_LINKS: [string, string, string][] = [
  ["Privacy Policy", "प्राइवेसी पॉलिसी", "/privacy"],
  ["Terms & Conditions", "नियम और शर्तें", "/terms"],
  ["Cookie Policy", "कुकी पॉलिसी", "/cookie-policy"],
  ["Disclaimer", "डिस्क्लेमर", "/disclaimer"],
  ["Refunds & Cancellation", "रिफ़ंड और कैंसिलेशन", "/refund-policy"],
];

type SectionProps = { id?: string; className?: string; children?: React.ReactNode };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Frame of the policy pages. Each `<section>` that starts with an `<h2>` gets an address of its own and a line in the
 * contents list by itself. `path` is set on policies (row of policies, contents, breadcrumbs) and left out on Contact.
 */
export function LegalPage({ title, updated, path, children }: { title: string; updated?: string; path?: string; children: React.ReactNode }) {
  const toc: { id: string; title: string }[] = [];
  const body = Children.map(children, (c) => {
    if (!isValidElement(c) || c.type !== "section") return c;
    const section = c as ReactElement<SectionProps>;
    const h2 = Children.toArray(section.props.children).find((x) => isValidElement(x) && x.type === "h2") as ReactElement<{ children?: React.ReactNode }> | undefined;
    const name = typeof h2?.props.children === "string" ? h2.props.children : "";
    if (!name) return c;
    const id = section.props.id ?? slug(name);
    toc.push({ id, title: name });
    return cloneElement(section, { id, className: "scroll-mt-24" });
  });
  const contents = (
    <ol className="space-y-0.5 text-sm">
      {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} className="block rounded-lg px-3 py-1.5 text-muted hover:bg-brand-soft hover:text-brand">{t.title}</a></li>)}
    </ol>
  );
  return (
    <div className={`mx-auto px-4 pb-14 pt-8 sm:px-6 ${path ? "max-w-6xl" : "max-w-3xl"}`}>
      {path && (
        <>
          <Breadcrumbs crumbs={[{ name: title, path }]} />
          <nav aria-label="Policies" className="mt-6 flex flex-wrap gap-2">
            {LEGAL_LINKS.map(([name, , href]) => (
              <Link key={href} href={href} aria-current={href === path ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold ${href === path ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand hover:text-brand"}`}>{name}</Link>
            ))}
          </nav>
        </>
      )}
      <div className={path ? "mt-10 grid gap-10 lg:grid-cols-[230px_minmax(0,1fr)]" : "mt-6"}>
        {path && (
          <aside>
            <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto lg:block">
              <p className="mb-2 px-3 text-xs font-bold uppercase tracking-widest text-muted">On this page</p>
              {contents}
            </nav>
            <details className="rounded-2xl border border-line bg-white p-4 lg:hidden">
              <summary className="cursor-pointer font-semibold">On this page</summary>
              <div className="mt-2">{contents}</div>
            </details>
          </aside>
        )}
        <article className="min-w-0 max-w-3xl">
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
          {updated && <p className="mt-3 text-sm text-muted">Last updated: {updated}</p>}
          <div className="mt-8 space-y-9 text-[15px] leading-7 text-ink/85 [&_a]:font-semibold [&_a]:text-brand [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
            {body}
          </div>
        </article>
      </div>
    </div>
  );
}

export function Contact() {
  const email = supportEmail();
  return email ? <a href={`mailto:${email}`}>{email}</a> : <>the contact details on kalavix.in</>;
}

/** Simple table that becomes one block per row on phones. The first column is the row's name. */
export function LegalTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white text-sm leading-6">
      <table className="w-full max-sm:block">
        <thead className="bg-paper text-left max-sm:sr-only"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line max-sm:block">
          {rows.map((r, i) => (
            <tr key={i} className="align-top max-sm:block max-sm:px-4 max-sm:py-3">
              {r.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="px-4 py-3 text-left font-semibold max-sm:block max-sm:p-0">{cell}</th>
                ) : (
                  <td key={j} className="px-4 py-3 max-sm:mt-1 max-sm:block max-sm:p-0"><span className="font-semibold text-muted sm:hidden">{head[j]}: </span>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Who runs Kalavix and who answers complaints, on every policy that needs it. */
export function OfficerCard() {
  const o = grievanceOfficer();
  const biz = businessInfo();
  return (
    <address className="mt-4 rounded-2xl border border-line bg-white p-5 not-italic">
      <b className="block text-ink">{o.name ? `${o.name}, Grievance Officer` : "Grievance Officer"}</b>
      {COMPANY.name}
      <br />CIN: {COMPANY.cin}
      {biz.address && <><br /><span className="whitespace-pre-line">{biz.address}</span></>}
      {o.email && <><br />Email: <a href={`mailto:${o.email}`}>{o.email}</a></>}
      {biz.phone && <><br />Phone: <a href={`tel:${biz.phone.replace(/[^\d+]/g, "")}`}>{biz.phone}</a></>}
    </address>
  );
}
