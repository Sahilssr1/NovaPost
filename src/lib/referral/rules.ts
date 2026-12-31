import { z } from "zod";
import { PAN_RE, UPI_RE, displayNameSchema } from "../creator-rules";
import { stateName } from "../billing";

/**
 * Settings and plain maths of the three programmes: Refer & Earn, Affiliate Partner and Ambassador.
 * Safe on server and browser. Everything here can be changed in Admin → Referrals & affiliates → Settings
 * (Setting "referrals"). Money is in paise, rates are in basis points (1500 = 15%).
 */

export const PROGRAMS = ["REFER", "AFFILIATE", "AMBASSADOR"] as const;
export type Program = (typeof PROGRAMS)[number];
export type PartnerProgram = Exclude<Program, "REFER">;
export const PROGRAM_NAME: Record<Program, string> = { REFER: "Refer & Earn", AFFILIATE: "Affiliate Partner", AMBASSADOR: "Ambassador" };

/** Shown as the example code. Real codes are longer, so nobody can own it. */
export const SAMPLE_CODE = "KALAVIX2027";
export const CODE_RE = /^[A-Z0-9]{5,20}$/;
/** What someone typed or a link carried, as a code. Null when it can't be one. */
export const cleanCode = (v: unknown): string | null => {
  const c = typeof v === "string" ? v.trim().toUpperCase() : "";
  return CODE_RE.test(c) ? c : null;
};

export const CHANNELS = ["whatsapp", "telegram", "facebook", "instagram", "copy"] as const;
export const cleanChannel = (v: unknown): string | null => ((CHANNELS as readonly string[]).includes(String(v)) ? String(v) : null);

const id = z.string().regex(/^[a-z0-9-]{1,24}$/);
const milestoneSchema = z.object({
  id, // stays the same when the number changes: a reward is given once per id
  count: z.number().int().min(1).max(100_000),
  credits: z.number().int().min(0).max(100_000),
  premiumDays: z.number().int().min(0).max(1100),
  ambassador: z.boolean(),
  /** the credits are the normal reward of that referral, not extra ones */
  included: z.boolean(),
});
export type Milestone = z.infer<typeof milestoneSchema>;

const levelSchema = z.object({ id, name: z.string().trim().min(2).max(24), from: z.number().int().min(1).max(1_000_000), rateBps: z.number().int().min(0).max(9000) });
export type Level = z.infer<typeof levelSchema>;

export const referralConfigSchema = z
  .object({
    refer: z.object({
      enabled: z.boolean(),
      referrerCredits: z.number().int().min(0).max(10_000),
      friendCredits: z.number().int().min(0).max(10_000),
      minPaymentPaise: z.number().int().min(100).max(10_000_000), // smallest first payment that counts
      creditExpiryDays: z.number().int().min(0).max(3650), // 0 = never
      premiumPlan: z.string().max(20),
      milestones: z.array(milestoneSchema).max(20),
      pass: z.object({ enabled: z.boolean(), planCode: z.string().max(20), days: z.number().int().min(1).max(366), credits: z.number().int().min(1).max(100_000) }),
    }),
    affiliate: z.object({
      open: z.boolean(), // accepts applications
      levels: z.array(levelSchema).min(1).max(10),
      levelPolicy: z.enum(["FUTURE", "ALL"]),
    }),
    ambassador: z.object({
      open: z.boolean(),
      eligibleOnly: z.boolean(), // only people who reached the milestone or the sales below may apply
      eligibleSales: z.number().int().min(1).max(1_000_000), // affiliate sales that make someone eligible
      rateBps: z.number().int().min(0).max(9000),
    }),
    commission: z.object({
      exGst: z.boolean(), // work it out on the price without 18% GST
      renewalMonths: z.number().int().min(0).max(120), // 0 = only the first plan payment of a customer
      holdDays: z.number().int().min(0).max(180),
      autoApprove: z.boolean(),
    }),
    payout: z.object({ open: z.boolean(), minPaise: z.number().int().min(100).max(100_000_000) }),
    reversal: z.object({ credits: z.enum(["TAKE_BACK", "KEEP"]), milestones: z.enum(["TAKE_BACK", "KEEP"]), onAdminCancel: z.enum(["REVERSE", "KEEP"]) }),
    attributionDays: z.number().int().min(1).max(30), // how long an opened invite link is remembered (the cookie lives 30 days)
    fraud: z.object({ dailySignupsPerCode: z.number().int().min(2).max(10_000) }),
  })
  .superRefine((c, ctx) => {
    const up = (list: number[], path: (string | number)[], message: string) => list.some((n, i) => i > 0 && n <= list[i - 1]) && ctx.addIssue({ code: "custom", path, message });
    up(c.affiliate.levels.map((l) => l.from), ["affiliate", "levels"], "Each level must start at a higher number than the one before.");
    up(c.refer.milestones.map((m) => m.count), ["refer", "milestones"], "Each milestone needs a higher number of referrals than the one before.");
    if (c.affiliate.levels[0]?.from !== 1) ctx.addIssue({ code: "custom", path: ["affiliate", "levels"], message: "The first level must start at 1 sale." });
    for (const [path, list] of [["affiliate", c.affiliate.levels], ["refer", c.refer.milestones]] as const)
      if (new Set(list.map((x) => x.id)).size !== list.length) ctx.addIssue({ code: "custom", path: [path], message: "Two rows have the same id." });
  });
export type ReferralConfig = z.infer<typeof referralConfigSchema>;

const ms = (count: number, x: Partial<Milestone>): Milestone => ({ id: `m${count}`, count, credits: 0, premiumDays: 0, ambassador: false, included: false, ...x });

export const DEFAULT_REFERRAL_CONFIG: ReferralConfig = {
  refer: {
    enabled: true,
    referrerCredits: 20,
    friendCredits: 10,
    minPaymentPaise: 100,
    creditExpiryDays: 0,
    premiumPlan: "PREMIUM",
    milestones: [ms(1, { credits: 20, included: true }), ms(5, { credits: 50 }), ms(10, { premiumDays: 7 }), ms(25, { premiumDays: 30 }), ms(50, { premiumDays: 90 }), ms(100, { premiumDays: 365 }), ms(250, { ambassador: true })],
    pass: { enabled: false, planCode: "PLUS", days: 7, credits: 100 },
  },
  affiliate: {
    open: true,
    levels: [
      { id: "starter", name: "Starter", from: 1, rateBps: 1500 },
      { id: "silver", name: "Silver", from: 26, rateBps: 2000 },
      { id: "gold", name: "Gold", from: 101, rateBps: 2500 },
      { id: "platinum", name: "Platinum", from: 251, rateBps: 3000 },
    ],
    levelPolicy: "FUTURE",
  },
  ambassador: { open: true, eligibleOnly: false, eligibleSales: 101, rateBps: 3000 },
  commission: { exGst: true, renewalMonths: 0, holdDays: 30, autoApprove: true },
  payout: { open: true, minPaise: 50_000 },
  reversal: { credits: "TAKE_BACK", milestones: "TAKE_BACK", onAdminCancel: "REVERSE" },
  attributionDays: 30,
  fraud: { dailySignupsPerCode: 20 },
};

/* ---------- maths ---------- */

/** The level of the nth sale. Before the first sale it is the first level. */
export function levelAt(levels: Level[], sales: number): Level {
  return [...levels].reverse().find((l) => sales >= l.from) ?? levels[0];
}
export const nextLevel = (levels: Level[], sales: number): Level | null => levels.find((l) => l.from > sales) ?? null;

/** The part of a price commission is worked out on. Prices include 18% GST. */
export const commissionBase = (paise: number, exGst: boolean) => (exGst ? paise - Math.round((paise * 18) / 118) : paise);
/** Whole paise, rounded down. */
export const commissionOf = (basePaise: number, rateBps: number) => Math.floor((basePaise * rateBps) / 10_000);
export const percent = (bps: number) => `${+(bps / 100).toFixed(2)}%`;

export const inviteLink = (site: string, code: string, channel?: string) => `${site}/signup?ref=${code}${channel ? `&via=${channel}` : ""}`;

/** "Priya Sharma" → "P•••": the inviter sees that someone joined, not who. */
export const maskName = (name: string) => `${[...name.trim()][0]?.toUpperCase() ?? "?"}•••`;

/* ---------- forms ---------- */

const districtSchema = z.string().trim().min(2, "Enter your district").max(60);
export const applyPartnerSchema = z.discriminatedUnion("program", [
  z.object({
    program: z.literal("AFFILIATE"),
    displayName: displayNameSchema,
    promoUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Enter a full link starting with https://").default(""),
    about: z.string().trim().min(20, "Tell us in a sentence or two (at least 20 letters)").max(600),
    phone: z.string().trim().default(""),
    agree: z.literal(true, { error: "Please accept the programme terms" }),
  }),
  z.object({
    program: z.literal("AMBASSADOR"),
    displayName: displayNameSchema,
    promoUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Enter a full link starting with https://").default(""),
    about: z.string().trim().min(20, "Tell us in a sentence or two (at least 20 letters)").max(600),
    phone: z.string().trim().regex(/^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/, "Enter a 10-digit mobile number"),
    state: z.string().refine((s) => !!stateName(s), "Choose your state"),
    district: districtSchema,
    agree: z.literal(true, { error: "Please accept the programme terms" }),
  }),
]);

const pan = z.string().trim().toUpperCase().refine((v) => PAN_RE.test(v), "Enter your 10-character PAN, like ABCDE1234F");
const accountName = z.string().trim().min(2, "Enter the name on the account").max(80);
export const payoutSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("UPI"), name: accountName, pan, upiId: z.string().trim().max(120).refine((v) => UPI_RE.test(v), "Enter a UPI ID like yourname@okaxis") }),
  z.object({
    method: z.literal("BANK"),
    name: accountName,
    pan,
    account: z.string().trim().regex(/^\d{9,18}$/, "Enter the account number (9 to 18 digits)"),
    ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter the 11-character IFSC, like SBIN0001234"),
  }),
]);
export type Payout = z.infer<typeof payoutSchema>;

export const PARTNER_STATUSES = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;
export const WITHDRAWAL_STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PAID"] as const;
export const MONTH_RE = /^20\d\d-(0[1-9]|1[0-2])$/;

/** Plain words for the signs the fraud check looks at. */
export const FLAG_TEXT: Record<string, string> = {
  SAME_MAILBOX: "Same mailbox as the person who invited",
  REPEAT_SIGNUP: "This mailbox already had an account",
  SAME_DEVICE: "Same browser as the person who invited",
  SAME_PHONE: "Same phone number as the person who invited",
  SAME_PAYER: "Paid with the same UPI ID as the person who invited",
  OTHER_ACCOUNT_DEVICE: "Same browser as another account",
  OTHER_ACCOUNT_PAYER: "Paid with the same UPI ID or phone as another invited customer",
  BURST: "Very many sign-ups with this code in one day",
  SAME_IP: "Same internet connection as the person who invited (often normal)",
  BUSY_IP: "Many sign-ups from this internet connection (often normal on mobile data)",
};
