import { z } from "zod";
import { NO_LINK_MESSAGE, hasLink } from "./person-name";

/**
 * Checks a partial save (PATCH): every field is optional, and only the fields that were sent come back.
 * Never use `schema.partial().parse()` for this: it also fills in the defaults of the fields that were
 * not sent, so saving one field would reset the others.
 */
export function parsePartial<S extends z.ZodObject>(schema: S, json: unknown): Partial<z.output<S>> {
  const data = schema.partial().parse(json) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(data).filter(([k]) => k in (json as object))) as Partial<z.output<S>>;
}

/**
 * For data from `parsePartial`: a field that was sent empty becomes null, so the saved value is removed.
 * (Prisma skips `undefined`, which would silently keep the old phone number, logo, …)
 */
export const clearEmptied = <T extends object>(data: T) =>
  Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === undefined ? null : v])) as { [K in keyof T]: undefined extends T[K] ? Exclude<T[K], undefined> | null : T[K] };

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128)
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const nameSchema = z.string().trim().min(2, "Enter your name").max(80).refine((v) => !hasLink(v), NO_LINK_MESSAGE);

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  /** the notice was shown and the box ticked (DPDP Act s.6) */
  consent: z.literal(true, "Please tick this box to create your account."),
  /** invite code, when someone types one (a link is remembered in a cookie) */
  ref: z.string().trim().max(30).optional(),
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password").max(128) });

export const ROLES = ["USER", "EDITOR", "ADMIN"] as const;
export const USER_STATUSES = ["ACTIVE", "SUSPENDED"] as const;
export const TEMPLATE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export const FESTIVAL_TYPES = ["HINDU", "MUSLIM", "SIKH", "CHRISTIAN", "JAIN", "BUDDHIST", "NATIONAL", "INTERNATIONAL", "REGIONAL", "ANNIVERSARY", "AWARENESS"] as const;

export const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => !v || /^(https?:\/\/|\/)/.test(v), "Must be a URL");

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
