import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { listPage, listQuery } from "../admin-list";
import { stateName } from "../billing";
import { indiaDayStart } from "../india-time";
import { targetProgress } from "./commission";
import { balancesOf } from "./partners";
import { FLAG_TEXT, PROGRAMS, percent, type Payout } from "./rules";
import { partnerNumbers } from "./stats";
import { readPayout } from "./secret";
import { rs, when, word } from "./reports";
import type { Sheet } from "./sheet";

/** The lists of Admin → Referrals & affiliates; the same filters are used for the files. */
export const VIEWS = ["users", "referrals", "partners", "withdrawals", "commissions", "reversals", "audit"] as const;
const day = z.string().regex(/^20\d\d-\d\d-\d\d$/).or(z.literal("")).default("");
export const viewQuery = listQuery.extend({
  view: z.enum(VIEWS),
  program: z.enum(["", ...PROGRAMS]).default(""),
  status: z.string().max(20).default(""),
  review: z.string().max(20).default(""),
  partner: z.string().max(40).default(""),
  user: z.string().max(40).default(""),
  from: day,
  to: day,
});
export type ViewQuery = z.infer<typeof viewQuery>;

const person = { select: { id: true, name: true, email: true, status: true } } as const;
const hit = (q: string) => ({ OR: [{ name: { contains: q } }, { email: { contains: q } }] });
const dates = (b: ViewQuery) => (b.from || b.to ? { createdAt: { ...(b.from ? { gte: indiaDayStart(b.from) } : {}), ...(b.to ? { lt: new Date(indiaDayStart(b.to).getTime() + 86_400_000) } : {}) } } : {});
const order = [{ createdAt: "desc" as const }, { id: "desc" as const }];
type Range = { skip?: number; take: number };

/* ---------- people and their links ---------- */

const usersWhere = (b: ViewQuery): Prisma.ReferralCodeWhereInput => ({
  user: { status: { not: "DELETED" } },
  ...(b.program ? { program: b.program } : {}),
  ...(b.status ? { status: b.status } : {}),
  ...(b.q ? { OR: [{ code: { contains: b.q.toUpperCase() } }, { user: hit(b.q) }] } : {}),
});
async function users(b: ViewQuery, range: Range) {
  const rows = await prisma.referralCode.findMany({ where: usersWhere(b), ...range, orderBy: b.q ? order : [{ referrals: { _count: "desc" } }, ...order], include: { user: { select: { ...person.select, credits: true, planCredits: true } }, _count: { select: { clicks: true, referrals: true } } } });
  const ids = rows.map((r) => r.id);
  const count = async (where: Prisma.ReferralWhereInput) => new Map((await prisma.referral.groupBy({ by: ["codeId"], where: { ...where, codeId: { in: ids } }, _count: true })).map((x) => [x.codeId, x._count]));
  const [verified, paid, done] = await Promise.all([count({ verifiedAt: { not: null } }), count({ firstPaymentAt: { not: null } }), count({ status: "SUCCESSFUL" })]);
  return rows.map((r) => ({
    id: r.id, code: r.code, program: r.program, status: r.status, statusReason: r.statusReason, user: { id: r.user.id, name: r.user.name, email: r.user.email, status: r.user.status, credits: r.user.credits, total: r.user.credits + r.user.planCredits },
    clicks: r._count.clicks, signups: r._count.referrals, verified: verified.get(r.id) ?? 0, paid: paid.get(r.id) ?? 0, successful: done.get(r.id) ?? 0,
  }));
}

/* ---------- who invited whom ---------- */

const referralsWhere = (b: ViewQuery): Prisma.ReferralWhereInput => ({
  ...(b.program ? { program: b.program } : {}),
  ...(b.status ? { status: b.status } : {}),
  ...(b.review ? { review: b.review } : {}),
  ...(b.user ? { referrerId: b.user } : {}),
  ...dates(b),
  ...(b.q ? { OR: [{ code: { code: { contains: b.q.toUpperCase() } } }, { referrer: hit(b.q) }, { referred: hit(b.q) }] } : {}),
});
async function referrals(b: ViewQuery, range: Range) {
  const rows = await prisma.referral.findMany({ where: referralsWhere(b), ...range, orderBy: order, include: { referrer: person, referred: person, code: { select: { code: true } }, commissions: { where: { reversedAt: null }, select: { amountPaise: true, status: true } } } });
  return rows.map((r) => ({
    id: r.id, program: r.program, code: r.code.code, channel: r.channel, status: r.status, review: r.review, risk: r.risk, reviewNote: r.reviewNote, reverseReason: r.reverseReason,
    flags: (r.flags as { code: string }[]).map((f) => FLAG_TEXT[f.code] ?? f.code),
    referrer: r.referrer, referred: r.referred, createdAt: r.createdAt, verifiedAt: r.verifiedAt, firstPaymentAt: r.firstPaymentAt, firstDesignAt: r.firstDesignAt, successfulAt: r.successfulAt,
    commissionPaise: r.commissions.reduce((n, c) => n + (c.status === "REVERSED" ? 0 : c.amountPaise), 0),
  }));
}

/* ---------- partners ---------- */

const partnersWhere = (b: ViewQuery): Prisma.PartnerProfileWhereInput => ({
  user: { status: { not: "DELETED" } },
  ...(b.program ? { program: b.program } : {}),
  ...(b.status ? { status: b.status } : {}),
  ...(b.partner ? { id: b.partner } : {}),
  ...(b.q ? { OR: [{ displayName: { contains: b.q } }, { district: { contains: b.q } }, { user: { OR: [...hit(b.q).OR, { referralCodes: { some: { code: { contains: b.q.toUpperCase() } } } }] } }] } : {}),
});
async function partners(b: ViewQuery, range: Range) {
  const rows = await prisma.partnerProfile.findMany({ where: partnersWhere(b), ...range, orderBy: order, include: { user: { select: { ...person.select, createdAt: true, referralCodes: { select: { id: true, code: true, program: true, status: true } }, milestoneAwards: { where: { ambassador: true, status: "AWARDED" }, select: { id: true } } } }, targets: { orderBy: { month: "desc" }, take: 6 } } });
  const ids = rows.map((r) => r.id), pans = rows.flatMap((r) => (r.panHash ? [r.panHash] : [])), pays = rows.flatMap((r) => (r.payoutHash ? [r.payoutHash] : []));
  const [bal, num, same, affiliates] = await Promise.all([
    balancesOf(ids),
    partnerNumbers(ids),
    prisma.partnerProfile.findMany({ where: { OR: [{ panHash: { in: pans } }, { payoutHash: { in: pays } }] }, select: { id: true, userId: true, displayName: true, panHash: true, payoutHash: true } }),
    prisma.partnerProfile.findMany({ where: { userId: { in: rows.map((r) => r.userId) }, program: "AFFILIATE" }, select: { id: true, userId: true } }),
  ]);
  const sold = await partnerNumbers(affiliates.map((a) => a.id));
  const done = new Map(await Promise.all(rows.flatMap((r) => r.targets.map(async (t) => [t.id, await targetProgress(prisma, r.id, t.month, t.metric)] as const))));
  return rows.map(({ payoutData: _data, payoutHash, panHash, user: { referralCodes, milestoneAwards, ...user }, ...p }) => ({
    ...p, user, targets: p.targets.map((t) => ({ ...t, done: done.get(t.id) ?? 0 })), stateName: p.state ? stateName(p.state) : null,
    code: referralCodes.find((c) => c.program === p.program) ?? null,
    balance: bal[p.id], numbers: num[p.id],
    milestone: milestoneAwards.length > 0,
    affiliateCustomers: p.program === "AMBASSADOR" ? (sold[affiliates.find((a) => a.userId === p.userId)?.id ?? ""]?.customers ?? null) : null,
    // the same PAN or account on two people can mean one person with several accounts
    sameAs: same.filter((o) => o.userId !== p.userId && ((panHash && o.panHash === panHash) || (payoutHash && o.payoutHash === payoutHash))).map((o) => `${o.panHash === panHash ? "same PAN" : "same payout account"} as ${o.displayName}`),
  }));
}

/* ---------- withdrawals ---------- */

const withdrawalsWhere = (b: ViewQuery): Prisma.WithdrawalWhereInput => ({
  ...(b.status === "OPEN" ? { status: { in: ["PENDING", "UNDER_REVIEW", "APPROVED"] } } : b.status ? { status: b.status } : {}),
  ...(b.program || b.q ? { profile: { ...(b.program ? { program: b.program } : {}), ...(b.q ? { OR: [{ displayName: { contains: b.q } }, { user: hit(b.q) }, { withdrawals: { some: { reference: { contains: b.q.toUpperCase() } } } }] } : {}) } } : {}),
  ...(b.partner ? { profileId: b.partner } : {}),
  ...dates(b),
});
async function withdrawals(b: ViewQuery, range: Range) {
  const rows = await prisma.withdrawal.findMany({ where: withdrawalsWhere(b), ...range, orderBy: order, include: { profile: { select: { id: true, displayName: true, program: true, status: true, panHash: true, payoutHint: true, user: person } }, _count: { select: { commissions: true } } } });
  return rows.map(({ payoutData: _data, openKey: _key, _count, profile: { panHash: _pan, ...profile }, ...w }) => ({ ...w, profile, rows: _count.commissions, changedDetails: profile.payoutHint !== w.payoutHint }));
}
/** The full account of one request, for the admin who pays it. Every look is written in the log by the route. */
export async function payoutOf(withdrawalId: string): Promise<Payout | null> {
  const w = await prisma.withdrawal.findUnique({ where: { id: withdrawalId }, select: { payoutData: true } });
  return readPayout(w?.payoutData);
}

/* ---------- commission ---------- */

const commissionsWhere = (b: ViewQuery): Prisma.CommissionWhereInput => ({
  ...(b.status ? { status: b.status } : {}),
  ...(b.partner ? { profileId: b.partner } : {}),
  ...dates(b),
  ...(b.program || b.q ? { profile: { ...(b.program ? { program: b.program } : {}), ...(b.q ? { OR: [{ displayName: { contains: b.q } }, { user: { OR: [...hit(b.q).OR, { referralCodes: { some: { code: { contains: b.q.toUpperCase() } } } }] } }] } : {}) } } : {}),
});
async function commissions(b: ViewQuery, range: Range) {
  const rows = await prisma.commission.findMany({ where: commissionsWhere(b), ...range, orderBy: order, include: { profile: { select: { id: true, displayName: true, program: true, user: person } }, referral: { select: { review: true, referred: person } }, withdrawal: { select: { reference: true, status: true } } } });
  const pays = await prisma.payment.findMany({ where: { id: { in: rows.flatMap((r) => (r.paymentId ? [r.paymentId] : [])) } }, select: { id: true, razorpayPaymentId: true } });
  return rows.map((r) => ({ ...r, reference: pays.find((p) => p.id === r.paymentId)?.razorpayPaymentId ?? null }));
}

/* ---------- refunds and the log ---------- */

const reversalsWhere = (b: ViewQuery): Prisma.ReversalWhereInput => ({ ...(b.status ? { reason: b.status } : {}), ...dates(b), ...(b.q ? { reference: { contains: b.q } } : {}) });
async function reversals(b: ViewQuery, range: Range) {
  const rows = await prisma.reversal.findMany({ where: reversalsWhere(b), ...range, orderBy: order });
  const refs = await prisma.referral.findMany({ where: { id: { in: rows.flatMap((r) => (r.referralId ? [r.referralId] : [])) } }, select: { id: true, program: true, referrer: person, referred: person } });
  return rows.map((r) => ({ ...r, referral: refs.find((x) => x.id === r.referralId) ?? null }));
}

const LOG = ["referral.", "partner.", "withdrawal.", "admin.referral", "admin.partner", "admin.withdrawal", "admin.commission", "admin.credits"];
const auditWhere = (b: ViewQuery): Prisma.ActivityLogWhereInput => ({
  AND: [
    { OR: LOG.map((p) => ({ action: { startsWith: b.status === "admin" && !p.startsWith("admin") ? "admin.referral" : p } })) },
    ...(b.q ? [{ OR: [{ action: { contains: b.q } }, { entityId: b.q }, { user: hit(b.q) }] }] : []),
  ],
  ...dates(b),
});
const audit = (b: ViewQuery, range: Range) => prisma.activityLog.findMany({ where: auditWhere(b), ...range, orderBy: order, select: { id: true, action: true, entityType: true, entityId: true, meta: true, createdAt: true, user: person } });

/* ---------- one door for all ---------- */

export function list(b: ViewQuery) {
  switch (b.view) {
    case "users": return listPage(b, () => prisma.referralCode.count({ where: usersWhere(b) }), (r) => users(b, r));
    case "referrals": return listPage(b, () => prisma.referral.count({ where: referralsWhere(b) }), (r) => referrals(b, r));
    case "partners": return listPage(b, () => prisma.partnerProfile.count({ where: partnersWhere(b) }), (r) => partners(b, r));
    case "withdrawals": return listPage(b, () => prisma.withdrawal.count({ where: withdrawalsWhere(b) }), (r) => withdrawals(b, r));
    case "commissions": return listPage(b, () => prisma.commission.count({ where: commissionsWhere(b) }), (r) => commissions(b, r));
    case "reversals": return listPage(b, () => prisma.reversal.count({ where: reversalsWhere(b) }), (r) => reversals(b, r));
    case "audit": return listPage(b, () => prisma.activityLog.count({ where: auditWhere(b) }), (r) => audit(b, r));
  }
}
export type UserRow = Awaited<ReturnType<typeof users>>[number];
export type ReferralRow = Awaited<ReturnType<typeof referrals>>[number];
export type PartnerRow = Awaited<ReturnType<typeof partners>>[number];
export type WithdrawalRow = Awaited<ReturnType<typeof withdrawals>>[number];
export type CommissionRow = Awaited<ReturnType<typeof commissions>>[number];
export type ReversalRow = Awaited<ReturnType<typeof reversals>>[number];
export type AuditRow = Awaited<ReturnType<typeof audit>>[number];

/** Fetches a list for a file in steps, so a long one doesn't need one huge query. */
async function all<T>(get: (r: Range) => Promise<T[]>, max = 20_000) {
  const out: T[] = [];
  while (out.length < max) {
    const part = await get({ skip: out.length, take: 500 });
    out.push(...part);
    if (part.length < 500) break;
  }
  return out;
}

export async function viewSheet(b: ViewQuery): Promise<Sheet> {
  switch (b.view) {
    case "users": return { name: "People and links", head: ["Name", "Email", "Code", "Programme", "Link", "Clicks", "Registrations", "Verified", "First payments", "Successful", "Wallet credits"], rows: (await all((r) => users(b, r))).map((x) => [x.user.name, x.user.email, x.code, word(x.program), word(x.status), x.clicks, x.signups, x.verified, x.paid, x.successful, x.user.total]) };
    case "referrals": return { name: "Referrals", head: ["Date", "Programme", "Code", "Shared by", "Invited by", "Inviter email", "Customer", "Customer email", "Status", "Fraud check", "Risk", "Signs", "Verified", "First payment", "First design", "Successful", "Commission (Rs)"], rows: (await all((r) => referrals(b, r))).map((x) => [when(x.createdAt), word(x.program), x.code, x.channel, x.referrer.name, x.referrer.email, x.referred.name, x.referred.email, word(x.status), word(x.review), x.risk, x.flags.join("; "), when(x.verifiedAt), when(x.firstPaymentAt), when(x.firstDesignAt), when(x.successfulAt), rs(x.commissionPaise)]) };
    case "partners": return { name: "Partners", head: ["Applied", "Programme", "Name", "Email", "Status", "Code", "District", "State", "Own rate", "Customers", "Sales", "Revenue (Rs)", "Pending (Rs)", "Approved, not paid (Rs)", "Available (Rs)", "Paid (Rs)"], rows: (await all((r) => partners(b, r))).map((x) => [when(x.createdAt), word(x.program), x.displayName, x.user.email, word(x.status), x.code?.code, x.district, x.stateName, x.customRateBps === null ? "" : percent(x.customRateBps), x.numbers.customers, x.numbers.sales, rs(x.numbers.revenuePaise), rs(x.balance.pending), rs(x.balance.approved), rs(x.balance.available), rs(x.balance.withdrawn)]) };
    case "withdrawals": return { name: "Withdrawals", head: ["Asked", "Partner", "Email", "Programme", "Amount (Rs)", "Tax held back (Rs)", "Sent (Rs)", "Status", "Paid to", "Reference", "Paid on", "Remarks"], rows: (await all((r) => withdrawals(b, r))).map((x) => [when(x.createdAt), x.profile.displayName, x.profile.user.email, word(x.profile.program), rs(x.amountPaise), rs(x.tdsPaise), x.status === "PAID" ? rs(x.amountPaise - x.tdsPaise) : "", word(x.status), x.payoutHint, x.reference, when(x.paidAt), x.remarks]) };
    case "commissions": return { name: "Commission", head: ["Date", "Partner", "Email", "Programme", "Type", "Customer email", "Plan", "Paid (Rs)", "Worked out on (Rs)", "Rate", "Level", "Commission (Rs)", "Status", "Approved from", "Reason", "Note", "Razorpay payment", "Payout reference", "Transaction ID"], rows: (await all((r) => commissions(b, r))).map((x) => [when(x.createdAt), x.profile.displayName, x.profile.user.email, word(x.profile.program), word(x.kind), x.referral?.referred.email, x.planName, rs(x.grossPaise), rs(x.basePaise), x.rateBps ? percent(x.rateBps) : "", x.level, rs(x.amountPaise), word(x.status), when(x.approveAt), x.reverseReason ? word(x.reverseReason) : "", x.note ? word(x.note) : "", x.reference, x.withdrawal?.reference, x.id]) };
    case "reversals": return { name: "Refunds", head: ["Date", "Reason", "Razorpay payment", "Programme", "Partner or inviter", "Customer", "Commission taken back (Rs)", "Credits due", "Credits taken", "Premium days taken"], rows: (await all((r) => reversals(b, r))).map((x) => [when(x.createdAt), word(x.reason), x.reference, x.referral ? word(x.referral.program) : "", x.referral?.referrer.email, x.referral?.referred.email, rs(x.commissionPaise), x.creditsDue, x.creditsTaken, x.premiumDays]) };
    case "audit": return { name: "Log", head: ["Date", "Who", "What", "About", "Details"], rows: (await all((r) => audit(b, r))).map((x) => [when(x.createdAt), x.user?.email ?? "system", x.action, `${x.entityType ?? ""} ${x.entityId ?? ""}`.trim(), x.meta ? JSON.stringify(x.meta) : ""]) };
  }
}
