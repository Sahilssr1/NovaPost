/**
 * Privacy rules in one place (DPDP Act 2023 and DPDP Rules 2025). Safe on server and client.
 * Change NOTICE_VERSION whenever the Privacy Policy changes what is collected, why, or who gets it: every consent is
 * saved with the version the person saw (ActivityLog "consent.given").
 */
export const NOTICE_VERSION = "2026-12-31-2";
export const LEGAL_UPDATED = "31 December 2026";

/** What someone can ask for in Settings → Your privacy. */
export const PRIVACY_REQUESTS = {
  access: { en: "See what data you have about me", hi: "मेरा कौन-सा डेटा आपके पास है, यह बताएँ" },
  correction: { en: "Correct or complete my data", hi: "मेरा डेटा ठीक या पूरा करें" },
  erasure: { en: "Erase some of my data", hi: "मेरा कुछ डेटा मिटाएँ" },
  withdraw: { en: "Withdraw my consent", hi: "मेरी सहमति वापस लें" },
  nominate: { en: "Name a person who can act for me", hi: "मेरी ओर से काम करने वाला व्यक्ति नामित करें" },
  grievance: { en: "Make a complaint about my data", hi: "मेरे डेटा से जुड़ी शिकायत करें" },
} as const;
export type PrivacyRequest = keyof typeof PRIVACY_REQUESTS;
export const PRIVACY_REQUEST_KEYS = Object.keys(PRIVACY_REQUESTS) as [PrivacyRequest, ...PrivacyRequest[]];
/** We promise 30 days. The law's limit for complaints is 90 (rule 14(3)). */
export const REPLY_DAYS = 30;
