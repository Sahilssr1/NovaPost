import "server-only";
import { z } from "zod";
import { prisma } from "./db";
import { FESTIVAL_TYPES, slugify } from "./validation";
import { TIERS } from "./tiers";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().or(z.literal("").transform(() => undefined));
const str = (max: number) => z.string().trim().max(max);
const optStr = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

/** Admin-editable reference tables, so taxonomy changes never need a code change. */
export const ENTITIES = {
  categories: {
    label: "Categories",
    schema: z.object({ name: str(60).min(1), nameHi: optStr(60), slug: optStr(60), icon: optStr(40), color: hex, sortOrder: z.coerce.number().int().default(0), active: z.boolean().default(true) }),
    delegate: () => prisma.category,
    orderBy: { sortOrder: "asc" as const },
    idField: "id",
    withCount: true,
  },
  industries: {
    label: "Industries",
    schema: z.object({ name: str(60).min(1), nameHi: optStr(60), slug: optStr(60), description: optStr(300), icon: optStr(60), color: hex, sortOrder: z.coerce.number().int().default(0), active: z.boolean().default(true) }),
    delegate: () => prisma.industry,
    orderBy: { sortOrder: "asc" as const },
    idField: "id",
    withCount: true,
  },
  festivals: {
    label: "Festivals & events",
    schema: z.object({
      name: str(80).min(1), nameHi: optStr(80), slug: optStr(80), type: z.enum(FESTIVAL_TYPES),
      date: z.coerce.date(), endDate: z.coerce.date().optional().nullable(), isTentative: z.boolean().default(false),
      region: optStr(120), description: optStr(400), color: hex, active: z.boolean().default(true),
    }),
    delegate: () => prisma.festival,
    orderBy: { date: "asc" as const },
    idField: "id",
    withCount: true,
  },
  languages: {
    label: "Languages",
    schema: z.object({ code: str(8).min(2).regex(/^[a-z-]+$/), name: str(40).min(1), nativeName: str(40).min(1), active: z.boolean().default(true) }),
    delegate: () => prisma.language,
    orderBy: { name: "asc" as const },
    idField: "code",
    withCount: true,
  },
  licenses: {
    label: "Licences",
    schema: z.object({
      code: str(40).min(2).regex(/^[A-Z0-9.-]+$/, "Use upper-case code like CC-BY-4.0"), name: str(120).min(1), url: optStr(300),
      commercialUse: z.boolean().default(true), requiresAttribution: z.boolean().default(false), allowsModification: z.boolean().default(true), notes: optStr(1000),
    }),
    delegate: () => prisma.license,
    orderBy: { code: "asc" as const },
    idField: "id",
    withCount: false,
  },
  plans: {
    label: "Plans & pricing",
    schema: z.object({
      code: str(20).min(2).regex(/^[A-Z_]+$/), name: str(40).min(1), tagline: optStr(120),
      priceMonthlyPaise: z.coerce.number().int().min(0), priceYearlyPaise: z.coerce.number().int().min(0), currency: z.string().length(3).default("INR"),
      features: z.array(str(120)).max(20),
      limits: z.object({
        monthlyCredits: z.coerce.number().int().min(0).max(1000000).default(0),
        maxDesigns: z.coerce.number().int().min(-1), maxBrandKits: z.coerce.number().int().min(0), premiumTemplates: z.boolean().default(false), includedTier: z.enum(TIERS).default("ESSENTIALS"), maxExportScale: z.coerce.number().min(1).max(4),
        pdfExport: z.boolean().default(true), videoExport: z.boolean().default(true), aiCreditsMonthly: z.coerce.number().int().min(0), uploadsMb: z.coerce.number().int().min(0), teamSeats: z.coerce.number().int().min(1),
      }),
      highlight: z.boolean().default(false), active: z.boolean().default(true), sortOrder: z.coerce.number().int().default(0),
    }),
    delegate: () => prisma.plan,
    orderBy: { sortOrder: "asc" as const },
    idField: "id",
    withCount: false,
  },
  creditPacks: {
    label: "Credit packs",
    schema: z.object({
      code: str(20).min(2).regex(/^[A-Z0-9_]+$/, "Upper-case code like PACK_25"), name: str(40).min(1),
      credits: z.coerce.number().int().min(1).max(100000), bonus: z.coerce.number().int().min(0).max(100000).default(0),
      pricePaise: z.coerce.number().int().min(100, "Price must be at least ₹1"),
      highlight: z.boolean().default(false), active: z.boolean().default(true), sortOrder: z.coerce.number().int().default(0),
    }),
    delegate: () => prisma.creditPack,
    orderBy: { sortOrder: "asc" as const },
    idField: "id",
    withCount: false,
  },
} as const;

export type EntityKey = keyof typeof ENTITIES;
export const isEntity = (k: string): k is EntityKey => k in ENTITIES;

export function normalise(entity: EntityKey, data: Record<string, unknown>) {
  if ("slug" in ENTITIES[entity].schema.shape && !data.slug && "name" in data && typeof data.name === "string") data.slug = slugify(data.name);
  if ("slug" in data && !data.slug) delete data.slug; // every item needs one: keep the saved slug
  // plans: keep the old premiumTemplates flag in step with the included tier
  if (entity === "plans" && data.limits && typeof data.limits === "object") {
    const l = data.limits as Record<string, unknown>;
    if (typeof l.includedTier === "string") l.premiumTemplates = l.includedTier !== "ESSENTIALS";
  }
  return data;
}
