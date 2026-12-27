import { formatIndia } from "./india-time";

/**
 * Client-side form layout for the admin catalogue pages. The server-side rules
 * live in admin-entities.ts; keep the keys in step with those schemas.
 */
export type FieldType = "text" | "textarea" | "number" | "rupees" | "color" | "bool" | "select" | "date" | "list";
export type FieldDef = { key: string; label: string; type: FieldType; required?: boolean; hint?: string; options?: { value: string; label: string }[]; half?: boolean };
export type EntityUi = {
  title: string;
  sub: string;
  singular: string;
  idField: "id" | "code";
  titleOf: (item: Record<string, unknown>) => string;
  subtitleOf: (item: Record<string, unknown>) => string;
  fields: FieldDef[];
  defaults: Record<string, unknown>;
};

const FESTIVAL_TYPES = ["HINDU", "MUSLIM", "SIKH", "CHRISTIAN", "JAIN", "BUDDHIST", "NATIONAL", "INTERNATIONAL", "REGIONAL", "ANNIVERSARY", "AWARENESS"];
const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const rupees = (paise: unknown) => `₹${(Number(paise) / 100).toLocaleString("en-IN")}`;
const day = (d: unknown) => (d ? formatIndia(String(d), { day: "numeric", month: "short", year: "numeric" }) : "");

const nameFields: FieldDef[] = [
  { key: "name", label: "Name (English)", type: "text", required: true, half: true },
  { key: "nameHi", label: "Name (Hindi)", type: "text", half: true },
  { key: "slug", label: "Web address name", type: "text", hint: "Lower-case, used in links. Leave empty to make one from the name.", half: true },
];

export const ENTITY_UI: Record<string, EntityUi> = {
  categories: {
    title: "Categories",
    sub: "The main groups users browse templates by.",
    singular: "category",
    idField: "id",
    titleOf: (i) => String(i.name),
    subtitleOf: (i) => [i.nameHi, `/${i.slug}`].filter(Boolean).join(" · "),
    fields: [
      ...nameFields,
      { key: "icon", label: "Icon name", type: "text", hint: "A Lucide icon name, e.g. Sparkles, Store", half: true },
      { key: "color", label: "Colour", type: "color", half: true },
      { key: "sortOrder", label: "Order", type: "number", hint: "Lower shows first", half: true },
      { key: "active", label: "Show on the site", type: "bool" },
    ],
    defaults: { name: "", nameHi: "", slug: "", icon: "", color: "#7955e9", sortOrder: 0, active: true },
  },
  industries: {
    title: "Industries",
    sub: "Business types, for the Business page and template filters.",
    singular: "industry",
    idField: "id",
    titleOf: (i) => String(i.name),
    subtitleOf: (i) => [i.nameHi, i.description].filter(Boolean).join(" · "),
    fields: [
      ...nameFields,
      { key: "icon", label: "Icon name", type: "text", hint: "A Lucide icon name, e.g. Utensils", half: true },
      { key: "description", label: "Short description", type: "textarea" },
      { key: "color", label: "Colour", type: "color", half: true },
      { key: "sortOrder", label: "Order", type: "number", half: true },
      { key: "active", label: "Show on the site", type: "bool" },
    ],
    defaults: { name: "", nameHi: "", slug: "", icon: "", description: "", color: "#7955e9", sortOrder: 0, active: true },
  },
  festivals: {
    title: "Festivals & events",
    sub: "Drives the festival calendar, reminders and festival filters. Add next year's dates here.",
    singular: "festival",
    idField: "id",
    titleOf: (i) => String(i.name),
    subtitleOf: (i) => [day(i.date) + (i.isTentative ? " (tentative)" : ""), cap(String(i.type)), i.region].filter(Boolean).join(" · "),
    fields: [
      ...nameFields,
      { key: "type", label: "Type", type: "select", required: true, half: true, options: FESTIVAL_TYPES.map((t) => ({ value: t, label: cap(t) })) },
      { key: "date", label: "Date", type: "date", required: true, half: true },
      { key: "endDate", label: "End date (if several days)", type: "date", half: true },
      { key: "region", label: "Region", type: "text", hint: "e.g. All India, Bengal, Punjab", half: true },
      { key: "color", label: "Colour", type: "color", half: true },
      { key: "description", label: "Description", type: "textarea" },
      { key: "isTentative", label: "Date depends on the moon (may shift by a day)", type: "bool" },
      { key: "active", label: "Show on the site", type: "bool" },
    ],
    defaults: { name: "", nameHi: "", slug: "", type: "HINDU", date: "", endDate: "", region: "", color: "#ff6b4a", description: "", isTentative: false, active: true },
  },
  languages: {
    title: "Languages",
    sub: "Languages templates can be tagged with.",
    singular: "language",
    idField: "code",
    titleOf: (i) => `${i.name} · ${i.nativeName}`,
    subtitleOf: (i) => `Code: ${i.code}`,
    fields: [
      { key: "code", label: "Code", type: "text", required: true, hint: "Lower-case, e.g. hi, ta, bn", half: true },
      { key: "name", label: "Name (English)", type: "text", required: true, half: true },
      { key: "nativeName", label: "Name in its own script", type: "text", required: true, half: true },
      { key: "active", label: "Available", type: "bool" },
    ],
    defaults: { code: "", name: "", nativeName: "", active: true },
  },
  licenses: {
    title: "Licences",
    sub: "Usage rights attached to templates and stock assets.",
    singular: "licence",
    idField: "id",
    titleOf: (i) => String(i.name),
    subtitleOf: (i) => [i.code, i.commercialUse ? "commercial use OK" : "no commercial use", i.requiresAttribution ? "credit required" : ""].filter(Boolean).join(" · "),
    fields: [
      { key: "code", label: "Code", type: "text", required: true, hint: "Upper-case, e.g. CC-BY-4.0", half: true },
      { key: "name", label: "Name", type: "text", required: true, half: true },
      { key: "url", label: "Licence web page", type: "text" },
      { key: "notes", label: "Notes", type: "textarea" },
      { key: "commercialUse", label: "Commercial use allowed", type: "bool" },
      { key: "requiresAttribution", label: "Credit required", type: "bool" },
      { key: "allowsModification", label: "Editing allowed", type: "bool" },
    ],
    defaults: { code: "", name: "", url: "", notes: "", commercialUse: true, requiresAttribution: false, allowsModification: true },
  },
  plans: {
    title: "Plans & pricing",
    sub: "What each plan costs and allows. Changes show on the Pricing page straight away.",
    singular: "plan",
    idField: "id",
    titleOf: (i) => String(i.name),
    subtitleOf: (i) => `${rupees(i.priceMonthlyPaise)}/month · ${rupees(i.priceYearlyPaise)}/year${i.highlight ? " · highlighted" : ""}`,
    fields: [
      { key: "code", label: "Code", type: "text", required: true, hint: "Upper-case, e.g. PRO", half: true },
      { key: "name", label: "Name", type: "text", required: true, half: true },
      { key: "tagline", label: "Tagline", type: "text" },
      { key: "priceMonthlyPaise", label: "Monthly price (₹)", type: "rupees", required: true, half: true },
      { key: "priceYearlyPaise", label: "Yearly price (₹)", type: "rupees", required: true, half: true },
      { key: "features", label: "Features shown on the Pricing page", type: "list", hint: "One per line" },
      { key: "limits.monthlyCredits", label: "Download credits per month", type: "number", hint: "Reset every month, used before the user's own credits", half: true },
      { key: "limits.maxDesigns", label: "Max designs", type: "number", hint: "-1 = unlimited", half: true },
      { key: "limits.maxBrandKits", label: "Brand kits", type: "number", half: true },
      { key: "limits.aiCreditsMonthly", label: "AI credits per month", type: "number", half: true },
      { key: "limits.uploadsMb", label: "Upload storage (MB)", type: "number", half: true },
      { key: "limits.maxExportScale", label: "HD included up to (×)", type: "number", hint: "1 = HD costs extra credits; 2–4 = included up to that size", half: true },
      { key: "limits.teamSeats", label: "Team seats", type: "number", half: true },
      { key: "limits.includedTier", label: "Templates included at the standard price", type: "select", hint: "Higher tiers cost their tier price in credits", options: [{ value: "ESSENTIALS", label: "Essentials only" }, { value: "PREMIUM", label: "Up to Premium" }, { value: "EXCLUSIVE", label: "Up to Exclusive" }, { value: "CORPORATE", label: "All, incl. Corporate" }] },
      { key: "highlight", label: "Highlight as “Most popular”", type: "bool" },
      { key: "active", label: "Offered on the site", type: "bool" },
      { key: "sortOrder", label: "Order", type: "number", half: true },
    ],
    defaults: {
      code: "", name: "", tagline: "", priceMonthlyPaise: 0, priceYearlyPaise: 0, currency: "INR", features: [],
      limits: { monthlyCredits: 0, maxDesigns: 25, maxBrandKits: 1, premiumTemplates: false, includedTier: "ESSENTIALS", maxExportScale: 1, pdfExport: false, videoExport: false, aiCreditsMonthly: 0, uploadsMb: 100, teamSeats: 1 },
      highlight: false, active: true, sortOrder: 0,
    },
  },
  creditPacks: {
    title: "Credit packs",
    sub: "One-time recharges anyone can buy. Changes show on the Pricing page straight away.",
    singular: "credit pack",
    idField: "id",
    titleOf: (i) => `${String(i.name)}`,
    subtitleOf: (i) => `${Number(i.credits) + Number(i.bonus || 0)} credits · ${rupees(i.pricePaise)}${i.highlight ? " · highlighted" : ""}${i.active ? "" : " · hidden"}`,
    fields: [
      { key: "code", label: "Code", type: "text", required: true, hint: "Upper-case, e.g. PACK_25", half: true },
      { key: "name", label: "Name", type: "text", required: true, hint: "e.g. Starter pack", half: true },
      { key: "credits", label: "Credits", type: "number", required: true, half: true },
      { key: "bonus", label: "Bonus credits", type: "number", hint: "Extra on top, for offers. 0 = none", half: true },
      { key: "pricePaise", label: "Price (₹)", type: "rupees", required: true, half: true },
      { key: "sortOrder", label: "Order", type: "number", half: true },
      { key: "highlight", label: "Highlight as “Best value”", type: "bool" },
      { key: "active", label: "Offered on the site", type: "bool" },
    ],
    defaults: { code: "", name: "", credits: 50, bonus: 0, pricePaise: 4900, highlight: false, active: true, sortOrder: 0 },
  },
};

export function getPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

export function setPath(obj: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const [head, ...rest] = path.split(".");
  if (!rest.length) return { ...obj, [head]: value };
  return { ...obj, [head]: setPath((obj[head] as Record<string, unknown>) ?? {}, rest.join("."), value) };
}
