import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { indiaDay, indiaDayStart, indiaMonth } from "../india-time";
import { VALID_SALE } from "./commission";
import { balancesOf } from "./partners";
import { PROGRAMS, type Program } from "./rules";

/** Numbers for the dashboards, always from the real rows. Dates are days in India. */
const DAY = 86_400_000;
const dayText = z.string().regex(/^20\d\d-\d\d-\d\d$/).refine((v) => !Number.isNaN(Date.parse(v)), "Choose a date");
export const rangeSchema = z.object({ from: dayText, to: dayText }).refine((r) => r.from <= r.to, "The first date must be before the last one").refine((r) => Date.parse(r.to) - Date.parse(r.from) <= 1100 * DAY, "Choose at most three years");
export type DateRange = z.infer<typeof rangeSchema>;
export const lastDays = (n: number): DateRange => ({ from: indiaDay(Date.now() - (n - 1) * DAY), to: indiaDay() });

export type Point = { key: string; clicks: number; signups: number; verified: number; paid: number; successful: number; sales: number; revenuePaise: number; commissionPaise: number };
export type Series = { unit: "day" | "month"; points: Point[]; total: Omit<Point, "key"> };
export type Scope = { program?: Program; userId?: string };

const none = () => ({ clicks: 0, signups: 0, verified: 0, paid: 0, successful: 0, sales: 0, revenuePaise: 0, commissionPaise: 0 });
/** Rows that still count as earned; a sale that was taken back is left out together with its changes. */
export const EARNED = { reversedAt: null, kind: { not: "CLAWBACK" }, status: { not: "REVERSED" } } satisfies Prisma.CommissionWhereInput;

export async function series(scope: Scope, range: DateRange): Promise<Series> {
  const from = indiaDayStart(range.from), to = new Date(indiaDayStart(range.to).getTime() + DAY);
  const unit = (to.getTime() - from.getTime()) / DAY > 62 ? "month" : "day";
  const keyOf = (d: Date) => (unit === "day" ? indiaDay(d) : indiaMonth(d));
  const points = new Map<string, Point>();
  for (let t = from.getTime() + DAY / 2; t < to.getTime(); t += DAY) if (!points.has(keyOf(new Date(t)))) points.set(keyOf(new Date(t)), { key: keyOf(new Date(t)), ...none() });
  const add = (d: Date | null, field: keyof Omit<Point, "key">, n = 1) => {
    const p = d && d >= from && d < to ? points.get(keyOf(d)) : undefined;
    if (p) p[field] += n;
  };

  const code = { ...(scope.program ? { program: scope.program } : {}), ...(scope.userId ? { userId: scope.userId } : {}) };
  const ref = { ...(scope.program ? { program: scope.program } : {}), ...(scope.userId ? { referrerId: scope.userId } : {}) };
  const between = { gte: from, lt: to };
  const profile = { ...(scope.program ? { program: scope.program } : {}), ...(scope.userId ? { userId: scope.userId } : {}) };
  const [clicks, referrals, money] = await Promise.all([
    prisma.referralClick.groupBy({ by: ["day"], where: { code, day: { gte: range.from, lte: range.to } }, _count: true }),
    prisma.referral.findMany({ where: { ...ref, status: { not: "BLOCKED" }, OR: [{ createdAt: between }, { verifiedAt: between }, { firstPaymentAt: between }, { successfulAt: between }] }, select: { createdAt: true, verifiedAt: true, firstPaymentAt: true, successfulAt: true, status: true } }),
    scope.program === "REFER" ? [] : prisma.commission.findMany({ where: { ...EARNED, profile, createdAt: between }, select: { createdAt: true, kind: true, grossPaise: true, amountPaise: true } }),
  ]);
  for (const c of clicks) {
    const p = points.get(unit === "day" ? c.day : c.day.slice(0, 7));
    if (p) p.clicks += c._count;
  }
  for (const r of referrals) {
    add(r.createdAt, "signups");
    add(r.verifiedAt, "verified");
    add(r.firstPaymentAt, "paid");
    if (r.status === "SUCCESSFUL") add(r.successfulAt, "successful");
  }
  for (const m of money) {
    add(m.createdAt, "commissionPaise", m.amountPaise);
    if (m.kind === "SALE") add(m.createdAt, "sales");
    if (m.grossPaise) add(m.createdAt, "revenuePaise", m.grossPaise);
  }
  if (!scope.userId && (!scope.program || scope.program === "REFER")) {
    const paid = await prisma.payment.findMany({ where: { status: "PAID", paidAt: between, user: { referredBy: { program: "REFER", status: { not: "BLOCKED" } } } }, select: { paidAt: true, amountPaise: true } });
    for (const p of paid) add(p.paidAt, "revenuePaise", p.amountPaise);
  }
  const list = [...points.values()];
  const total = none();
  for (const p of list) for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += p[k];
  return { unit, points: list, total };
}

/** Counts since the start for one person's link. */
export async function funnel(userId: string, program: Program) {
  const where = { referrerId: userId, program };
  const [clicks, signups, verified, paid, pending, successful, reversed, checking] = await Promise.all([
    prisma.referralClick.count({ where: { code: { userId, program } } }),
    prisma.referral.count({ where: { ...where, status: { not: "BLOCKED" } } }),
    prisma.referral.count({ where: { ...where, status: { not: "BLOCKED" }, verifiedAt: { not: null } } }),
    prisma.referral.count({ where: { ...where, status: { not: "BLOCKED" }, firstPaymentAt: { not: null } } }),
    prisma.referral.count({ where: { ...where, status: "PENDING" } }),
    prisma.referral.count({ where: { ...where, status: "SUCCESSFUL" } }),
    prisma.referral.count({ where: { ...where, status: "REVERSED" } }),
    prisma.referral.count({ where: { ...where, review: "FLAGGED" } }),
  ]);
  return { clicks, signups, verified, paid, pending, successful, reversed, checking };
}

/** Customers with a counting sale, sales and revenue per partner. */
export async function partnerNumbers(profileIds: string[]) {
  const out: Record<string, { customers: number; sales: number; revenuePaise: number; earnedPaise: number }> = Object.fromEntries(profileIds.map((id) => [id, { customers: 0, sales: 0, revenuePaise: 0, earnedPaise: 0 }]));
  if (!profileIds.length) return out;
  const [sales, people, sums] = await Promise.all([
    prisma.commission.groupBy({ by: ["profileId"], where: { ...VALID_SALE, profileId: { in: profileIds } }, _count: true }),
    prisma.commission.findMany({ where: { ...VALID_SALE, profileId: { in: profileIds } }, distinct: ["profileId", "referralId"], select: { profileId: true } }),
    prisma.commission.groupBy({ by: ["profileId"], where: { ...EARNED, profileId: { in: profileIds } }, _sum: { grossPaise: true, amountPaise: true } }),
  ]);
  for (const s of sales) out[s.profileId].sales = s._count;
  for (const p of people) out[p.profileId].customers++;
  for (const s of sums) {
    out[s.profileId].revenuePaise = s._sum.grossPaise ?? 0;
    out[s.profileId].earnedPaise = s._sum.amountPaise ?? 0;
  }
  return out;
}

/** Customers of a partner who still have a paid plan running. */
export const activeCustomers = (userId: string, program: Program) =>
  prisma.referral.count({ where: { referrerId: userId, program, status: "SUCCESSFUL", referred: { status: "ACTIVE", subscriptions: { some: { status: "ACTIVE", source: "PAID", currentPeriodEnd: { gt: new Date() } } } } } });

/* ---------- admin overview ---------- */

export async function adminOverview(range: DateRange, program?: Program) {
  const from = indiaDayStart(range.from), to = new Date(indiaDayStart(range.to).getTime() + DAY);
  const between = { gte: from, lt: to };
  const [line, programmes, status, paidOut, grants, levels, top, todo, reversed, ledger, growth] = await Promise.all([
    series({ program }, range),
    Promise.all(PROGRAMS.map(async (p) => ({ program: p, ...(await series({ program: p }, range)).total }))),
    prisma.commission.groupBy({ by: ["status"], where: { status: { in: ["PENDING", "APPROVED"] } }, _sum: { amountPaise: true } }),
    prisma.withdrawal.aggregate({ where: { status: "PAID" }, _sum: { amountPaise: true, tdsPaise: true }, _count: true }),
    prisma.creditGrant.groupBy({ by: ["status"], _sum: { amount: true, remaining: true } }),
    prisma.commission.groupBy({ by: ["level", "kind"], where: { ...EARNED, createdAt: between, ...(program ? { profile: { program } } : {}) }, _sum: { amountPaise: true } }),
    topPartners(between),
    adminTodo(),
    prisma.reversal.aggregate({ where: { createdAt: between }, _count: true, _sum: { commissionPaise: true, creditsTaken: true } }),
    ledgerCheck(),
    growthOf(program),
  ]);
  const sum = (s: string) => status.find((x) => x.status === s)?._sum.amountPaise ?? 0;
  const dist = new Map<string, number>();
  for (const l of levels) {
    const name = l.kind === "INCENTIVE" ? "Incentives" : l.level ?? (l.kind === "SALE" ? "Ambassador" : "Corrections");
    dist.set(name, (dist.get(name) ?? 0) + (l._sum.amountPaise ?? 0));
  }
  return {
    series: line,
    programmes,
    money: { pendingPaise: sum("PENDING"), approvedPaise: sum("APPROVED"), liabilityPaise: Math.max(0, sum("PENDING") + sum("APPROVED")), paidOutPaise: paidOut._sum.amountPaise ?? 0, tdsPaise: paidOut._sum.tdsPaise ?? 0, payouts: paidOut._count },
    credits: { given: grants.reduce((n, g) => n + (g._sum.amount ?? 0), 0), left: grants.reduce((n, g) => n + (g.status === "ACTIVE" ? (g._sum.remaining ?? 0) : 0), 0) },
    reversals: { count: reversed._count, commissionPaise: reversed._sum.commissionPaise ?? 0, credits: reversed._sum.creditsTaken ?? 0 },
    distribution: [...dist].map(([name, paise]) => ({ name, paise })).filter((x) => x.paise !== 0).sort((a, b) => b.paise - a.paise),
    top,
    todo,
    ledger,
    growth,
  };
}
export type AdminOverview = Awaited<ReturnType<typeof adminOverview>>;

/** This month so far next to the same days of last month. */
async function growthOf(program?: Program) {
  const today = indiaDay(), start = `${today.slice(0, 7)}-01`;
  const before = indiaMonth(new Date(indiaDayStart(start).getTime() - DAY / 2));
  const lastDay = indiaDay(indiaDayStart(start).getTime() - DAY / 2);
  const until = `${before}-${today.slice(8)}`;
  const [now, last] = await Promise.all([series({ program }, { from: start, to: today }), series({ program }, { from: `${before}-01`, to: until < lastDay ? until : lastDay })]);
  return { now: now.total, last: last.total };
}

async function topPartners(between: { gte: Date; lt: Date }) {
  const rows = await prisma.commission.groupBy({ by: ["profileId"], where: { ...EARNED, createdAt: between }, _sum: { grossPaise: true, amountPaise: true } });
  const sales = await prisma.commission.groupBy({ by: ["profileId"], where: { ...VALID_SALE, createdAt: between }, _count: true });
  const people = await prisma.partnerProfile.findMany({ where: { id: { in: rows.map((r) => r.profileId) } }, select: { id: true, program: true, displayName: true, district: true } });
  const all = rows
    .map((r) => {
      const p = people.find((x) => x.id === r.profileId)!;
      return { id: p.id, program: p.program, name: p.displayName, district: p.district, sales: sales.find((s) => s.profileId === r.profileId)?._count ?? 0, revenuePaise: r._sum.grossPaise ?? 0, commissionPaise: r._sum.amountPaise ?? 0 };
    })
    .sort((a, b) => b.revenuePaise - a.revenuePaise);
  return { AFFILIATE: all.filter((x) => x.program === "AFFILIATE").slice(0, 10), AMBASSADOR: all.filter((x) => x.program === "AMBASSADOR").slice(0, 10) };
}

/** What waits for an admin. */
export async function adminTodo() {
  const [flagged, affiliates, ambassadors, withdrawals] = await Promise.all([
    prisma.referral.count({ where: { review: "FLAGGED" } }),
    prisma.partnerProfile.count({ where: { program: "AFFILIATE", status: "PENDING" } }),
    prisma.partnerProfile.count({ where: { program: "AMBASSADOR", status: "PENDING" } }),
    prisma.withdrawal.count({ where: { status: { in: ["PENDING", "UNDER_REVIEW", "APPROVED"] } } }),
  ]);
  return { flagged, affiliates, ambassadors, withdrawals, all: flagged + affiliates + ambassadors + withdrawals };
}

/** Every wallet must equal the balance of its last history entry. Lists the ones that don't. Deleted accounts are left out: before this check existed they were emptied without an entry. */
async function ledgerCheck() {
  const rows = await prisma.$queryRaw<{ email: string; wallet: number | bigint; history: number | bigint }[]>`
    SELECT u.email AS email, u.credits + u.planCredits AS wallet, COALESCE((SELECT t.balance FROM CreditTxn t WHERE t.userId = u.id ORDER BY t.createdAt DESC, t.id DESC LIMIT 1), 0) AS history
    FROM User u WHERE u.email NOT LIKE '%@deleted.kalavix.invalid' AND u.credits + u.planCredits <> COALESCE((SELECT t.balance FROM CreditTxn t WHERE t.userId = u.id ORDER BY t.createdAt DESC, t.id DESC LIMIT 1), 0) LIMIT 20`;
  return rows.map((r) => ({ email: r.email, wallet: Number(r.wallet), history: Number(r.history) }));
}

export { balancesOf };
