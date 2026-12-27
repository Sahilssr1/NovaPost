/* eslint-disable no-console */
/**
 * Corrects festival dates that were wrong in our own list (the seed never changes festivals that already exist).
 *
 *   docker compose --profile tools run --rm tools npx tsx prisma/festival-dates.ts
 *
 * Only changes a festival that still has the old wrong date, so dates edited in Admin are kept.
 * Safe to run more than once.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const india = (day: string) => new Date(`${day}T00:00:00+05:30`);

const FIXES = [
  // the sun enters Makara at 9:14 PM on 14 January, after sunset, so the festival is the next day
  { slug: "makar-sankranti-2027", wrong: "2027-01-14", right: "2027-01-15" },
  // Kartik Purnima is at sunrise on 14 November
  { slug: "guru-nanak-jayanti-2027", wrong: "2027-11-13", right: "2027-11-14" },
];

async function main() {
  for (const f of FIXES) {
    const r = await prisma.festival.updateMany({ where: { slug: f.slug, date: india(f.wrong) }, data: { date: india(f.right) } });
    console.log(r.count ? `${f.slug}: ${f.wrong} → ${f.right}` : `${f.slug}: nothing to change`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
