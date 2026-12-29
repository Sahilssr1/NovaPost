import { z } from "zod";
import { NO_LINK_MESSAGE, hasLink } from "./person-name";
import { TIERS, type Tier } from "./tiers";

/** Creator programme settings (Admin → Creators). Amounts are in paise. Shared by server and browser. */
export type CreatorConfig = {
  enabled: boolean; // accept new applications and submissions
  royaltyPaise: Record<Tier, number>; // the most a creator gets for one paid download, by template tier
  sharePercent: number; // never more than this share of what the customer paid for the credits used
  holdDays: number; // earnings wait this long before they can be paid (refunds, fraud)
  minPayoutPaise: number; // smallest amount paid out
};

export const DEFAULT_CREATOR_CONFIG: CreatorConfig = {
  enabled: true,
  royaltyPaise: { ESSENTIALS: 30, PREMIUM: 100, EXCLUSIVE: 200, CORPORATE: 300 },
  sharePercent: 40,
  holdDays: 30,
  minPayoutPaise: 50_000,
};

export const creatorConfigSchema = z.object({
  enabled: z.boolean(),
  royaltyPaise: z.object(Object.fromEntries(TIERS.map((t) => [t, z.number().int().min(0).max(100_000)])) as Record<Tier, z.ZodNumber>),
  sharePercent: z.number().int().min(1).max(100),
  holdDays: z.number().int().min(0).max(120),
  minPayoutPaise: z.number().int().min(100).max(10_000_000),
});

export const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.]{1,63}$/;
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/** Shows only the last 4 characters: XXXXXX123F. */
export const maskPan = (pan: string) => `${"X".repeat(Math.max(0, pan.length - 4))}${pan.slice(-4)}`;

/** ₹0.30, ₹12, ₹1,250.50 (Indian grouping). */
export function rupees(paise: number) {
  const r = paise / 100;
  return `₹${r.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export const CREATOR_STATUSES = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;

export const displayNameSchema = z.string().trim().min(2, "Enter the name buyers will see").max(60).refine((v) => !hasLink(v), NO_LINK_MESSAGE);

export const applySchema = z.object({
  displayName: displayNameSchema,
  bio: z.string().trim().max(300).optional().default(""),
  portfolioUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Enter a full link starting with https://"),
  upiId: z.string().trim().max(120).refine((v) => UPI_RE.test(v), "Enter a UPI ID like yourname@okaxis"),
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => PAN_RE.test(v), "Enter your 10-character PAN, like ABCDE1234F"),
  agree: z.literal(true, { error: "Please accept the creator terms" }),
});

export const submitSchema = z.object({
  designId: z.string().max(64),
  title: z.string().trim().min(3, "Give the template a title").max(100),
  description: z.string().trim().max(300).optional().default(""),
  categoryId: z.string().max(64).nullable().optional(),
  festivalId: z.string().max(64).nullable().optional(),
  industryId: z.string().max(64).nullable().optional(),
  languageCode: z.string().max(8).default("en"),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(12).default([]),
  original: z.literal(true, { error: "Confirm the design is your own work" }),
});
