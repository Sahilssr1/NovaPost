/* eslint-disable no-console */
/**
 * One-time update to the 5 memberships (Free, Lite, Plus, Pro, Premium) and the credit packs.
 *
 *   docker compose --profile tools run --rm tools npx tsx prisma/memberships.ts
 *
 * - Renames old plans in place (Starter → Lite, Agency → Premium), so existing
 *   subscriptions and payments keep pointing at the right plan.
 * - Sets each membership's name, prices, features and limits.
 * - Adds the credit packs if they don't exist (existing packs are left alone).
 * Runs only once: afterwards it does nothing, so later edits in Admin are kept.
 * Pass --force to apply the plan values again.
 */
import { PrismaClient, Prisma } from "@prisma/client";
import { CREDIT_PACKS, PLANS, PLAN_RENAMES } from "./catalog";

const prisma = new PrismaClient();
const MARK = "migration.memberships-v1";

async function main() {
  const force = process.argv.includes("--force");
  if (!force && (await prisma.setting.findUnique({ where: { key: MARK } }))) {
    console.log("Memberships were already set up. Nothing to do (use --force to apply again).");
    return;
  }
  for (const [from, to] of Object.entries(PLAN_RENAMES)) {
    const old = await prisma.plan.findUnique({ where: { code: from } });
    const exists = await prisma.plan.findUnique({ where: { code: to } });
    if (old && !exists) {
      await prisma.plan.update({ where: { id: old.id }, data: { code: to } });
      console.log(`Renamed plan ${from} → ${to}`);
    }
  }
  for (const p of PLANS) {
    const data = { ...p, highlight: !!p.highlight, active: true, features: p.features as Prisma.InputJsonValue, limits: p.limits as Prisma.InputJsonValue };
    await prisma.plan.upsert({ where: { code: p.code }, update: data, create: data });
    console.log(`Plan ${p.name}: ₹${p.priceMonthlyPaise / 100}/month, ${p.limits.monthlyCredits} credits/month`);
  }
  // any other old plans are hidden from the Pricing page (kept for history)
  const hidden = await prisma.plan.updateMany({ where: { code: { notIn: PLANS.map((p) => p.code) } }, data: { active: false, highlight: false } });
  if (hidden.count) console.log(`Hid ${hidden.count} old plan(s) from the Pricing page`);
  for (const c of CREDIT_PACKS) {
    await prisma.creditPack.upsert({ where: { code: c.code }, update: {}, create: { ...c, highlight: !!c.highlight } });
  }
  console.log(`Credit packs ready: ${CREDIT_PACKS.map((c) => `${c.credits} for ₹${c.pricePaise / 100}`).join(", ")}`);
  // everyone's plan credits are recalculated on their next visit
  await prisma.user.updateMany({ data: { planCreditsPeriod: null } });
  await prisma.setting.upsert({ where: { key: MARK }, update: { value: { at: new Date().toISOString() } }, create: { key: MARK, value: { at: new Date().toISOString() } } });
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
