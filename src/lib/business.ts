const env = (k: string) => process.env[k]?.trim() || "";

/** The company behind Kalavix, as registered. Shown on invoices, in the footer and on the policy pages. */
export const COMPANY = { name: "Spark Fusion Technologies Pvt. Ltd.", cin: "U62020BR2025PTC075348" } as const;

export const supportEmail = () => env("SUPPORT_EMAIL");
/** Business details shown in the footer and on the Contact and policy pages. All optional, set in .env; empty = not shown. */
export const businessInfo = () => ({ name: env("BUSINESS_NAME") || COMPANY.name, phone: env("SUPPORT_PHONE"), address: env("BUSINESS_ADDRESS"), email: supportEmail() });

/** Who answers privacy questions and complaints (DPDP Rules 2025, rule 9). GRIEVANCE_OFFICER = the person's name; empty = only the title is shown. */
export const grievanceOfficer = () => ({ name: env("GRIEVANCE_OFFICER"), email: env("GRIEVANCE_EMAIL") || supportEmail() });

/** Opens a WhatsApp chat with us (SUPPORT_WHATSAPP; a 10-digit Indian number gets 91). Null until it is set. */
export function whatsappLink(): string | null {
  const n = env("SUPPORT_WHATSAPP").replace(/\D/g, "").replace(/^0+/, "");
  if (n.length < 10) return null;
  return `https://wa.me/${n.length === 10 ? `91${n}` : n}`;
}

export const socialLinks = () =>
  [["Instagram", "SOCIAL_INSTAGRAM"], ["Facebook", "SOCIAL_FACEBOOK"], ["YouTube", "SOCIAL_YOUTUBE"], ["LinkedIn", "SOCIAL_LINKEDIN"]]
    .map(([name, key]) => ({ name, href: env(key) }))
    .filter((s) => /^https:\/\//.test(s.href));
