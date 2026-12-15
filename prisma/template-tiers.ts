/* eslint-disable no-console */
/**
 * One-time update for template tiers (Essentials / Premium / Exclusive / Corporate).
 *
 *   docker compose --profile tools run --rm tools npx tsx prisma/template-tiers.ts
 *
 * - Templates marked premium become the Premium tier (others stay Essentials).
 * - Each membership gets the tiers it includes: Plus → Premium, Pro → Exclusive, Premium → Corporate.
 * - Adds the tier line to those plans' feature lists.
 * Runs once; afterwards it does nothing (use --force to run again). Tiers set later in Admin are kept.
 */
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
const MARK = "migration.template-tiers-v1";
const PLAN_TIER: Record<string, { tier: string; feature: string; replace?: string }> = {
  FREE: { tier: "ESSENTIALS", feature: "" },
  LITE: { tier: "ESSENTIALS", feature: "" },
  PLUS: { tier: "PREMIUM", feature: "Premium templates included", replace: "All premium templates included" },
  PRO: { tier: "EXCLUSIVE", feature: "Premium + Exclusive templates included" },
  PREMIUM: { tier: "CORPORATE", feature: "All templates incl. Corporate" },
};

async function main() {
  if (!process.argv.includes("--force") && (await prisma.setting.findUnique({ where: { key: MARK } }))) {
    console.log("Template tiers were already set up. Nothing to do (use --force to run again).");
    return;
  }
  const t = await prisma.template.updateMany({ where: { isPremium: true, tier: "ESSENTIALS" }, data: { tier: "PREMIUM" } });
  console.log(`Templates moved to Premium tier: ${t.count}`);

  for (const plan of await prisma.plan.findMany()) {
    const rule = PLAN_TIER[plan.code];
    if (!rule) continue;
    const limits = { ...((plan.limits as Record<string, unknown>) ?? {}) };
    if (!limits.includedTier) limits.includedTier = rule.tier;
    limits.premiumTemplates = limits.includedTier !== "ESSENTIALS";
    let features = ((plan.features as string[]) ?? []).filter((f) => f !== rule.replace);
    if (rule.feature && !features.includes(rule.feature)) features = [features[0], rule.feature, ...features.slice(1)].filter(Boolean);
    await prisma.plan.update({ where: { id: plan.id }, data: { limits: limits as Prisma.InputJsonValue, features: features as Prisma.InputJsonValue } });
    console.log(`Plan ${plan.name}: includes up to ${limits.includedTier}`);
  }

  const groups = await prisma.template.groupBy({ by: ["tier"], _count: true });
  console.log("Templates per tier:", groups.map((g) => `${g.tier} ${g._count}`).join(", "));
  await prisma.setting.upsert({ where: { key: MARK }, update: { value: { at: new Date().toISOString() } }, create: { key: MARK, value: { at: new Date().toISOString() } } });
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
