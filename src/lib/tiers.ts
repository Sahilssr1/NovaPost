/**
 * Template tiers. Safe to import on server and client.
 *
 * ESSENTIALS  everyday templates, standard download price
 * PREMIUM     designer templates
 * EXCLUSIVE   hand-made, limited templates
 * CORPORATE   business / brand-grade templates
 *
 * Each tier has a credit price (Admin → Settings → Download credits) and a
 * membership includes tiers up to its `includedTier` (Admin → Plans).
 */
export const TIERS = ["ESSENTIALS", "PREMIUM", "EXCLUSIVE", "CORPORATE"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_INFO: Record<Tier, { label: string; labelHi: string; short: string; badge: string; dot: string }> = {
  ESSENTIALS: { label: "Essentials", labelHi: "एसेंशियल", short: "Essentials", badge: "bg-mint-soft text-[#0F6B4F]", dot: "bg-[#2BB673]" },
  PREMIUM: { label: "Premium", labelHi: "प्रीमियम", short: "Premium", badge: "bg-gradient-to-r from-[#FFD447] to-[#FF9F43] text-[#3A2400]", dot: "bg-[#FFB547]" },
  EXCLUSIVE: { label: "Exclusive", labelHi: "एक्सक्लूसिव", short: "Exclusive", badge: "bg-gradient-to-r from-[#7955E9] to-[#B455E9] text-white", dot: "bg-[#7955E9]" },
  CORPORATE: { label: "Corporate", labelHi: "कॉर्पोरेट", short: "Corporate", badge: "bg-gradient-to-r from-[#101828] to-[#344054] text-[#FFD447]", dot: "bg-[#101828] dark:bg-[#98A2B3]" },
};

export const isTier = (v: unknown): v is Tier => typeof v === "string" && (TIERS as readonly string[]).includes(v);
export const tierRank = (t: string) => Math.max(0, TIERS.indexOf(t as Tier));
export const asTier = (t: unknown, isPremium = false): Tier => (isTier(t) ? t : isPremium ? "PREMIUM" : "ESSENTIALS");

/** Highest tier a plan includes at the standard price. Older plans only had `premiumTemplates`. */
export function includedTier(limits: { includedTier?: unknown; premiumTemplates?: unknown } | null | undefined): Tier {
  if (isTier(limits?.includedTier)) return limits.includedTier;
  return limits?.premiumTemplates ? "PREMIUM" : "ESSENTIALS";
}
