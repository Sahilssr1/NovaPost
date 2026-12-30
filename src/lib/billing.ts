import { z } from "zod";

/** GST states and union territories with their codes. */
export const STATES: [string, string][] = [
  ["35", "Andaman and Nicobar Islands"], ["37", "Andhra Pradesh"], ["12", "Arunachal Pradesh"], ["18", "Assam"], ["10", "Bihar"], ["04", "Chandigarh"], ["22", "Chhattisgarh"],
  ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["07", "Delhi"], ["30", "Goa"], ["24", "Gujarat"], ["06", "Haryana"], ["02", "Himachal Pradesh"], ["01", "Jammu and Kashmir"],
  ["20", "Jharkhand"], ["29", "Karnataka"], ["32", "Kerala"], ["38", "Ladakh"], ["31", "Lakshadweep"], ["23", "Madhya Pradesh"], ["27", "Maharashtra"], ["14", "Manipur"],
  ["17", "Meghalaya"], ["15", "Mizoram"], ["13", "Nagaland"], ["21", "Odisha"], ["34", "Puducherry"], ["03", "Punjab"], ["08", "Rajasthan"], ["11", "Sikkim"], ["33", "Tamil Nadu"],
  ["36", "Telangana"], ["16", "Tripura"], ["09", "Uttar Pradesh"], ["05", "Uttarakhand"], ["19", "West Bengal"],
];
export const stateName = (code: string) => STATES.find(([c]) => c === code)?.[1] ?? "";

/** Is this a real GSTIN? The last character is a check digit, so typing mistakes are found. */
export function validGstin(v: string): boolean {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v) || !stateName(v.slice(0, 2))) return false;
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const n = chars.indexOf(v[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(n / 36) + (n % 36);
  }
  return chars[(36 - (sum % 36)) % 36] === v[14];
}

/** What a customer gives for their invoices. Only the state is needed; the rest is for businesses. */
export const billingSchema = z
  .object({
    state: z.string().refine((s) => !!stateName(s), "Choose your state"),
    company: z.string().trim().max(100).default(""),
    gstin: z.string().trim().toUpperCase().refine((s) => !s || validGstin(s), "This GSTIN isn't right. Please check it.").default(""),
    address: z.string().trim().max(160).default(""),
    pin: z.string().trim().refine((s) => !s || /^[1-9]\d{5}$/.test(s), "Enter a 6-digit PIN code").default(""),
  })
  .superRefine((b, ctx) => {
    if (b.gstin && b.gstin.slice(0, 2) !== b.state) ctx.addIssue({ code: "custom", path: ["state"], message: `This GSTIN belongs to ${stateName(b.gstin.slice(0, 2))}.` });
    if (b.gstin && !b.company) ctx.addIssue({ code: "custom", path: ["company"], message: "Enter the company name of this GSTIN" });
  });
export type Billing = z.infer<typeof billingSchema>;
