import "server-only";
import { prisma } from "../db";
import { formatIndia } from "../india-time";
import { STATUS_WORDS } from "./words";
import { maskName, percent, type Program } from "./rules";
import type { Cell, Sheet } from "./sheet";
import { series, type DateRange, type Scope } from "./stats";

export const when = (d: Date | null | undefined) => (d ? formatIndia(d, { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) : "");
export const rs = (paise: number) => paise / 100;
export const word = (s: string) => STATUS_WORDS[s] ?? s;

export async function seriesSheet(scope: Scope, range: DateRange): Promise<Sheet> {
  const s = await series(scope, range);
  const row = (key: string, p: Omit<(typeof s.points)[number], "key">): Cell[] => [key, p.clicks, p.signups, p.verified, p.paid, p.successful, p.sales, rs(p.revenuePaise), rs(p.commissionPaise)];
  return { name: "Report", head: [s.unit === "day" ? "Day" : "Month", "Clicks", "Registrations", "Verified", "First payments", "Successful", "Sales", "Revenue (Rs)", "Commission (Rs)"], rows: [...s.points.map((p) => row(p.key, p)), row("Total", s.total)] };
}

/** A partner's own money rows, or a member's own invites. Customers stay masked. */
export async function ownSheet(userId: string, program: Program): Promise<Sheet> {
  if (program === "REFER") {
    const rows = await prisma.referral.findMany({ where: { referrerId: userId, program, status: { not: "BLOCKED" } }, include: { referred: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20_000 });
    return { name: "Invites", head: ["Joined", "Friend", "Status", "Email checked", "First payment", "First design", "Successful"], rows: rows.map((r) => [when(r.createdAt), maskName(r.referred.name), word(r.status), when(r.verifiedAt), when(r.firstPaymentAt), when(r.firstDesignAt), when(r.successfulAt)]) };
  }
  const rows = await prisma.commission.findMany({ where: { profile: { userId, program } }, include: { referral: { select: { referred: { select: { name: true } } } }, withdrawal: { select: { reference: true } } }, orderBy: { createdAt: "desc" }, take: 20_000 });
  return {
    name: "Commission",
    head: ["Date", "Type", "Customer", "Plan", "Paid by customer (Rs)", "Commission is worked out on (Rs)", "Rate", "Level", "Commission (Rs)", "Status", "Reason", "Payout reference"],
    rows: rows.map((c) => [when(c.createdAt), word(c.kind), c.referral ? maskName(c.referral.referred.name) : "", c.planName, rs(c.grossPaise), rs(c.basePaise), c.rateBps ? percent(c.rateBps) : "", c.level, rs(c.amountPaise), word(c.status), c.reverseReason ? word(c.reverseReason) : c.note ? word(c.note) : "", c.withdrawal?.reference]),
  };
}
