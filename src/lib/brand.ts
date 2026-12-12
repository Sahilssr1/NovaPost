import { z } from "zod";
import { optionalUrl } from "./validation";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #7955E9");
const phone = z.string().trim().max(20).regex(/^[+\d][\d\s-]{5,19}$/, "Enter a valid phone number").optional().or(z.literal("").transform(() => undefined));

export const brandKitSchema = z.object({
  name: z.string().trim().min(1).max(60),
  businessName: z.string().trim().max(80).optional(),
  tagline: z.string().trim().max(120).optional(),
  logoUrl: optionalUrl,
  phone,
  whatsapp: phone,
  website: z.string().trim().max(120).optional(),
  email: z.string().trim().email("Enter a valid email").max(120).optional().or(z.literal("").transform(() => undefined)),
  address: z.string().trim().max(200).optional(),
  colors: z.array(hex).max(8).default([]),
  fonts: z.object({ heading: z.string().max(60).optional(), body: z.string().max(60).optional() }).default({}),
  socials: z
    .object({ instagram: z.string().max(80).optional(), facebook: z.string().max(80).optional(), youtube: z.string().max(80).optional(), x: z.string().max(80).optional(), linkedin: z.string().max(80).optional() })
    .default({}),
  isDefault: z.boolean().optional(),
});
export type BrandKitInput = z.infer<typeof brandKitSchema>;

export type BrandKitData = BrandKitInput & { id: string };
