export const supportEmail = () => process.env.SUPPORT_EMAIL?.trim() || "";
/** Optional business details shown on the Contact and policy pages (set in .env). */
export const businessInfo = () => ({
  name: process.env.BUSINESS_NAME?.trim() || "",
  phone: process.env.SUPPORT_PHONE?.trim() || "",
  address: process.env.BUSINESS_ADDRESS?.trim() || "",
  email: supportEmail(),
});

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">Kalavix</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-muted">Last updated: {updated}</p>
      <div className="mt-10 space-y-8 text-[15px] leading-7 text-ink/85 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5 [&_a]:font-semibold [&_a]:text-brand">
        {children}
      </div>
    </article>
  );
}

export function Contact() {
  const email = supportEmail();
  return email ? <a href={`mailto:${email}`}>{email}</a> : <>the contact details on kalavix.in</>;
}
