import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { DEFAULT_REFERRAL_CONFIG as D, referralConfigSchema, type ReferralConfig } from "./rules";

/** The saved settings on top of the defaults, so a new setting added later works without saving again. */
export async function getReferralConfig(): Promise<ReferralConfig> {
  const row = await prisma.setting.findUnique({ where: { key: "referrals" } });
  const v = (row?.value ?? {}) as Partial<ReferralConfig>;
  const merged = {
    ...D, ...v,
    refer: { ...D.refer, ...v.refer, pass: { ...D.refer.pass, ...v.refer?.pass } },
    affiliate: { ...D.affiliate, ...v.affiliate },
    ambassador: { ...D.ambassador, ...v.ambassador },
    commission: { ...D.commission, ...v.commission },
    payout: { ...D.payout, ...v.payout },
    reversal: { ...D.reversal, ...v.reversal },
    fraud: { ...D.fraud, ...v.fraud },
  };
  const ok = referralConfigSchema.safeParse(merged);
  if (!ok.success) console.error("[referral] saved settings are not valid, using the defaults");
  return ok.success ? ok.data : D;
}

export async function setReferralConfig(next: ReferralConfig) {
  const value = next as unknown as Prisma.InputJsonValue;
  await prisma.setting.upsert({ where: { key: "referrals" }, update: { value }, create: { key: "referrals", value } });
  return next;
}
