import { z } from "zod";
import { designDocSchema } from "./design/types";
import { LAYOUTS, PALETTES } from "./design/generator";
import { TEMPLATE_STATUSES } from "./validation";
import { TIERS } from "./tiers";

export const templateMetaSchema = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional(),
  format: z.string().max(40),
  kind: z.enum(["STATIC", "VIDEO"]).default("STATIC"),
  categoryId: z.string().nullable().optional(),
  industryId: z.string().nullable().optional(),
  festivalId: z.string().nullable().optional(),
  languageCode: z.string().max(8).default("en"),
  licenseId: z.string().nullable().optional(),
  isPremium: z.boolean().default(false),
  tier: z.enum(TIERS).optional(), // wins over isPremium when both are sent
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  status: z.enum(TEMPLATE_STATUSES).default("DRAFT"),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(30).default([]),
  thumbnailUrl: z.string().max(500).nullable().optional(),
});

export const recipeSchema = z.object({
  layout: z.enum(LAYOUTS as [string, ...string[]]),
  palette: z.enum(Object.keys(PALETTES) as [string, ...string[]]),
  headline: z.string().min(1).max(120),
  kicker: z.string().max(80).optional(),
  sub: z.string().max(200).optional(),
  cta: z.string().max(40).optional(),
  badge: z.string().max(40).optional(),
  motif: z.string().max(30).optional(),
  icon: z.string().max(60).optional(),
  hindi: z.boolean().optional(),
});

/** Import a structured template: either a full DesignDoc JSON, a generator recipe, or blank. */
export const templateCreateSchema = templateMetaSchema.extend({
  design: designDocSchema.optional(),
  recipe: recipeSchema.optional(),
});

/** Keeps `tier` and the older `isPremium` flag in step for create/update data. */
export function tierFields(body: { tier?: (typeof TIERS)[number]; isPremium?: boolean }, existingTier?: string) {
  if (body.tier) return { tier: body.tier, isPremium: body.tier !== "ESSENTIALS" };
  if (body.isPremium === undefined) return {};
  // only the old premium switch was sent: keep a higher tier if it already had one
  if (body.isPremium) return { isPremium: true, tier: existingTier && existingTier !== "ESSENTIALS" ? existingTier : "PREMIUM" };
  return { isPremium: false, tier: "ESSENTIALS" };
}
