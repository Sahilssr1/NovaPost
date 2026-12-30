import { z } from "zod";
import { optionalUrl } from "./validation";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #7955E9");
const phone = z.string().trim().max(20).regex(/^[+\d][\d\s-]{5,19}$/, "Enter a valid phone number").optional().or(z.literal("").transform(() => undefined));

/** How much one brand kit can hold. */
export const BRAND_LIMITS = { logos: 12, colors: 12, palettes: 10, photos: 40, graphics: 40, lines: 20, line: 160, voice: 500, guide: 1200 } as const;

/** Colours and fonts of a kit nobody has changed yet. */
export const KIT_COLORS = ["#7955E9", "#FF6B4A", "#FFD447"];
export const KIT_FONTS = { heading: "Bricolage Grotesque", body: "Poppins" };

/**
 * Text styles of a kit. A style without its own font uses the one named in `from`.
 * `size` = share of the page's shorter side when the style is added to a design.
 */
export const FONT_STYLES = [
  { key: "title", label: "Title", sample: "Grand opening today", size: 0.085, weight: 800, from: "heading" },
  { key: "subtitle", label: "Subtitle", sample: "Come and celebrate with us", size: 0.046, weight: 600, from: "subheading" },
  { key: "heading", label: "Heading", sample: "Fresh sweets every day", size: 0.06, weight: 700, from: null },
  { key: "subheading", label: "Subheading", sample: "Made at home with pure ghee", size: 0.042, weight: 600, from: "heading" },
  { key: "body", label: "Body text", sample: "Open every day from 9 am to 9 pm. Free home delivery nearby.", size: 0.032, weight: 400, from: null },
  { key: "quote", label: "Quote", sample: "“The best in town!”", size: 0.044, weight: 500, from: "subheading" },
  { key: "caption", label: "Small print", sample: "Offer valid while stocks last", size: 0.022, weight: 400, from: "body" },
] as const;
export type FontStyleKey = (typeof FONT_STYLES)[number]["key"];
type KitFonts = Partial<Record<FontStyleKey, string>>;

/** The font this style really has: its own, or the one it follows. */
export function fontOf(fonts: KitFonts, key: FontStyleKey): string | undefined {
  const from = FONT_STYLES.find((s) => s.key === key)?.from;
  return fonts[key] || (from ? fontOf(fonts, from) : undefined);
}

/** Parts of a kit that can have rules: what to do and what to avoid, one per line. */
export const GUIDE_PARTS = ["logos", "colors", "fonts", "voice", "photos", "graphics"] as const;
export type GuidePart = (typeof GUIDE_PARTS)[number];
const guideSchema = z.object({ note: z.string().max(BRAND_LIMITS.guide).default(""), dos: z.string().max(BRAND_LIMITS.guide).default(""), donts: z.string().max(BRAND_LIMITS.guide).default("") });
export type Guide = z.infer<typeof guideSchema>;

/** One of the user's own uploads (the routes check that it really is theirs, see `foreignAsset`). */
const assetSchema = z.object({
  url: z.string().max(300).regex(/^\/uploads\/[\w./-]+$/, "Upload the picture first"),
  name: z.string().trim().max(120).default(""),
  width: z.number().int().min(0).max(30000).nullish(),
  height: z.number().int().min(0).max(30000).nullish(),
});
export type BrandAsset = z.infer<typeof assetSchema>;

export const brandAssetsSchema = z.object({
  /** logos besides the main one (`logoUrl`) */
  logos: z.array(assetSchema).max(BRAND_LIMITS.logos).default([]),
  /** palettes besides the main one (`colors`) */
  palettes: z.array(z.object({ name: z.string().trim().max(40).default(""), colors: z.array(hex).max(BRAND_LIMITS.colors) })).max(BRAND_LIMITS.palettes).default([]),
  photos: z.array(assetSchema).max(BRAND_LIMITS.photos).default([]),
  graphics: z.array(assetSchema).max(BRAND_LIMITS.graphics).default([]),
  /** ready sentences to drop into a design */
  lines: z.array(z.string().trim().max(BRAND_LIMITS.line)).max(BRAND_LIMITS.lines).default([]),
  voice: z.string().max(BRAND_LIMITS.voice).default(""),
  guides: z.object({ logos: guideSchema.optional(), colors: guideSchema.optional(), fonts: guideSchema.optional(), voice: guideSchema.optional(), photos: guideSchema.optional(), graphics: guideSchema.optional() }).default({}),
});
export type BrandAssets = z.infer<typeof brandAssetsSchema>;

const font = z.string().max(60).optional();
export const brandKitSchema = z.object({
  name: z.string().trim().min(1, "Give the kit a name").max(60),
  businessName: z.string().trim().max(80).optional(),
  tagline: z.string().trim().max(120).optional(),
  logoUrl: optionalUrl,
  phone,
  whatsapp: phone,
  website: z.string().trim().max(120).optional(),
  email: z.string().trim().email("Enter a valid email").max(120).optional().or(z.literal("").transform(() => undefined)),
  address: z.string().trim().max(200).optional(),
  colors: z.array(hex).max(BRAND_LIMITS.colors).default([]),
  fonts: z.object({ title: font, subtitle: font, heading: font, subheading: font, body: font, quote: font, caption: font }).default({}),
  socials: z
    .object({ instagram: z.string().max(80).optional(), facebook: z.string().max(80).optional(), youtube: z.string().max(80).optional(), x: z.string().max(80).optional(), linkedin: z.string().max(80).optional() })
    .default({}),
  assets: brandAssetsSchema.optional(),
  isDefault: z.boolean().optional(),
});
export type BrandKitInput = z.infer<typeof brandKitSchema>;

/** The first picture in the kit that is not one of this user's own uploads. */
export function foreignAsset(userId: string, assets?: BrandAssets | null) {
  const mine = `/uploads/users/${userId}/`;
  return [...(assets?.logos ?? []), ...(assets?.photos ?? []), ...(assets?.graphics ?? [])].find((a) => !a.url.startsWith(mine) || a.url.includes(".."));
}

/** A brand kit as the pages and the editor use it: nothing is ever null. */
export type Kit = {
  id: string; name: string; businessName: string; tagline: string; logoUrl: string; phone: string; whatsapp: string; website: string; email: string; address: string;
  colors: string[]; fonts: KitFonts;
  socials: { instagram?: string; facebook?: string; youtube?: string; x?: string; linkedin?: string };
  assets: BrandAssets; isDefault: boolean;
};

export const EMPTY_ASSETS: BrandAssets = { logos: [], palettes: [], photos: [], graphics: [], lines: [], voice: "", guides: {} };

/** Turns a saved row (or the server's answer) into a `Kit`. */
export function toKit(row: object): Kit {
  const r = row as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
  return {
    id: s("id"), name: s("name"), businessName: s("businessName"), tagline: s("tagline"), logoUrl: s("logoUrl"), phone: s("phone"), whatsapp: s("whatsapp"),
    website: s("website"), email: s("email"), address: s("address"), isDefault: r.isDefault === true,
    colors: (r.colors as string[] | null) ?? [], fonts: (r.fonts as Kit["fonts"] | null) ?? {}, socials: (r.socials as Kit["socials"] | null) ?? {},
    assets: { ...EMPTY_ASSETS, ...((r.assets as Partial<BrandAssets> | null) ?? {}) },
  };
}

/** True while the kit still has the colours every new account starts with. */
export const startingColors = (colors: string[]) => colors.slice(0, 2).join().toUpperCase() === KIT_COLORS.slice(0, 2).join() && colors.length === 3;

/* ---------- readable colours ---------- */

function luminance(c: string) {
  const m = /^#?([0-9a-f]{6})/i.exec(c.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast between two #RRGGBB colours, 1 (same) to 21 (black on white). */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const INK = "#101828";
/** White or dark ink, whichever reads better on this colour. */
export const readableOn = (bg: string) => (contrast(bg, "#FFFFFF") >= 3.2 || contrast(bg, "#FFFFFF") >= contrast(bg, INK) ? "#FFFFFF" : INK);
