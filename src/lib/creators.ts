import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { asTier } from "./tiers";
import { appUrl } from "./site-url";
import { emailLayout, escapeHtml, sendMail } from "./mail";
import { getWallet } from "./credits";
import { supportEmail } from "./business";
import { DEFAULT_CREATOR_CONFIG, type CreatorConfig } from "./creator-rules";

export async function getCreatorConfig(): Promise<CreatorConfig> {
  const row = await prisma.setting.findUnique({ where: { key: "creators" } });
  const v = (row?.value as Partial<CreatorConfig>) ?? {};
  return { ...DEFAULT_CREATOR_CONFIG, ...v, royaltyPaise: { ...DEFAULT_CREATOR_CONFIG.royaltyPaise, ...(v.royaltyPaise ?? {}) } };
}

export async function setCreatorConfig(next: CreatorConfig) {
  const value = next as unknown as Prisma.InputJsonValue;
  await prisma.setting.upsert({ where: { key: "creators" }, update: { value }, create: { key: "creators", value } });
  return next;
}

/**
 * What the credits of one download were worth, in paise, from what this customer really paid:
 * - plan credits: the plan's price for a month ÷ its monthly credits (₹999 for 4,000 credits = 25 paise each),
 * - other credits: all their recharges ÷ all credits they got outside the plan (less refunded ones), so free welcome and gift credits count as ₹0.
 */
export async function creditsValuePaise(userId: string, fromPlan: number, fromWallet: number): Promise<number> {
  let value = 0;
  if (fromPlan > 0) {
    const sub = await prisma.subscription.findFirst({ where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: new Date() } }, orderBy: { createdAt: "desc" }, select: { planId: true, source: true } });
    const pay = sub?.source === "PAID" && (await prisma.payment.findFirst({ where: { userId, planId: sub.planId, status: "PAID" }, orderBy: { createdAt: "desc" }, select: { amountPaise: true, interval: true } }));
    if (pay) {
      const { monthlyCredits } = await getWallet(userId);
      if (monthlyCredits > 0) value += (fromPlan * pay.amountPaise) / (pay.interval === "YEARLY" ? 12 : 1) / monthlyCredits;
    }
  }
  if (fromWallet > 0) {
    const [paid, got] = await Promise.all([
      prisma.payment.aggregate({ where: { userId, packId: { not: null }, status: "PAID" }, _sum: { amountPaise: true } }),
      prisma.creditTxn.aggregate({ where: { userId, OR: [{ delta: { gt: 0 }, reason: { not: "MONTHLY" } }, { reason: { in: ["REFUND", "REVERSAL", "EXPIRED"] } }] }, _sum: { delta: true } }),
    ]);
    if (got._sum.delta) value += (fromWallet * (paid._sum.amountPaise ?? 0)) / got._sum.delta;
  }
  return value;
}

/**
 * Credits a creator for one charged download of their template. Rules:
 * - the template's author has an APPROVED creator profile,
 * - credits were actually charged (free re-downloads earn nothing),
 * - the downloader is not the creator and has paid Kalavix at least once (stops free-credit farming),
 * - one customer earns the creator money once per template (other sizes, formats and copies don't count again),
 * - the amount is the tier's rate, but never more than `sharePercent` of what the credits used were worth.
 * Never throws: a problem here must not break the user's download.
 */
export async function recordCreatorEarning(downloadId: string, used: { fromPlan: number; fromWallet: number }) {
  try {
    const d = await prisma.download.findUnique({ where: { id: downloadId }, select: { id: true, userId: true, templateId: true, credits: true } });
    if (!d?.templateId || d.credits <= 0) return null;
    const t = await prisma.template.findUnique({ where: { id: d.templateId }, select: { id: true, tier: true, isPremium: true, createdById: true } });
    if (!t?.createdById || t.createdById === d.userId) return null;
    const creator = await prisma.creatorProfile.findUnique({ where: { userId: t.createdById }, select: { id: true, status: true } });
    if (creator?.status !== "APPROVED") return null;
    const paid = await prisma.payment.count({ where: { userId: d.userId, status: "PAID" } });
    if (!paid) return null;
    const cfg = await getCreatorConfig();
    const tier = asTier(t.tier, t.isPremium);
    const share = ((await creditsValuePaise(d.userId, used.fromPlan, used.fromWallet)) * cfg.sharePercent) / 100;
    const amountPaise = Math.min(cfg.royaltyPaise[tier] ?? 0, Math.floor(share + 1e-6));
    if (amountPaise <= 0) return null;
    // earnings from before the "once per customer" rule have a random id, so look at the earlier downloads too
    const before = await prisma.download.findMany({ where: { userId: d.userId, templateId: t.id, id: { not: d.id }, credits: { gt: 0 } }, select: { id: true }, take: 500 });
    if (before.length && (await prisma.creatorEarning.count({ where: { downloadId: { in: before.map((x) => x.id) } } }))) return null;
    return await prisma.creatorEarning.create({
      // the id makes "once per customer and template" certain, also when two downloads arrive together
      data: { id: `${t.id}_${d.userId}`, creatorId: creator.id, templateId: t.id, downloadId: d.id, tier, amountPaise, availableAt: new Date(Date.now() + cfg.holdDays * 86_400_000) },
    });
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) console.error("[creators] earning not recorded:", (err as Error).message);
    return null;
  }
}

export type CreatorBalance = { heldPaise: number; availablePaise: number; paidPaise: number; downloads: number };

/** Earnings totals for one creator, or for many (keyed by creator id). */
export async function creatorBalances(creatorIds: string[]): Promise<Record<string, CreatorBalance>> {
  const now = new Date();
  const out: Record<string, CreatorBalance> = Object.fromEntries(creatorIds.map((id) => [id, { heldPaise: 0, availablePaise: 0, paidPaise: 0, downloads: 0 }]));
  if (!creatorIds.length) return out;
  const [held, available, paid] = await Promise.all([
    prisma.creatorEarning.groupBy({ by: ["creatorId"], where: { creatorId: { in: creatorIds }, status: "EARNED", availableAt: { gt: now } }, _sum: { amountPaise: true }, _count: true }),
    prisma.creatorEarning.groupBy({ by: ["creatorId"], where: { creatorId: { in: creatorIds }, status: "EARNED", availableAt: { lte: now } }, _sum: { amountPaise: true }, _count: true }),
    prisma.creatorEarning.groupBy({ by: ["creatorId"], where: { creatorId: { in: creatorIds }, status: "PAID" }, _sum: { amountPaise: true }, _count: true }),
  ]);
  for (const r of held) Object.assign(out[r.creatorId], { heldPaise: r._sum.amountPaise ?? 0, downloads: out[r.creatorId].downloads + r._count });
  for (const r of available) Object.assign(out[r.creatorId], { availablePaise: r._sum.amountPaise ?? 0, downloads: out[r.creatorId].downloads + r._count });
  for (const r of paid) Object.assign(out[r.creatorId], { paidPaise: r._sum.amountPaise ?? 0, downloads: out[r.creatorId].downloads + r._count });
  return out;
}

/** Short status email to a creator. Plain text is escaped; links point at the creator dashboard. */
export async function mailCreator(to: string, subject: string, heading: string, lines: string[]) {
  const url = `${appUrl()}/dashboard/creator`;
  const intro = lines.map((l) => escapeHtml(l)).join("<br><br>");
  await sendMail({
    to,
    subject,
    text: `${heading}\n\n${lines.join("\n\n")}\n\nOpen your creator dashboard: ${url}`,
    html: emailLayout({ heading, intro, button: { label: "Open creator dashboard", url } }),
  });
}

/** Tells the Kalavix team (SUPPORT_EMAIL) that something waits for them in Admin. Never put a PAN or UPI ID in here. */
export async function mailTeam(subject: string, heading: string, lines: string[], where: string) {
  const to = supportEmail();
  if (!to) return;
  const all = [...lines, `Open ${where} to check it.`];
  await sendMail({ to, subject, text: `${heading}\n\n${all.join("\n\n")}`, html: emailLayout({ heading, intro: all.map((l) => escapeHtml(l)).join("<br><br>") }) });
}

/** What waits for the team: applications, designs to review and creators who can be paid now. */
export async function creatorTodo() {
  const cfg = await getCreatorConfig();
  const [applications, review, due] = await Promise.all([
    prisma.creatorProfile.count({ where: { status: "PENDING" } }),
    prisma.template.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.creatorEarning.groupBy({ by: ["creatorId"], where: { status: "EARNED", availableAt: { lte: new Date() } }, _sum: { amountPaise: true } }),
  ]);
  return { applications, review, payouts: due.filter((d) => (d._sum.amountPaise ?? 0) >= cfg.minPayoutPaise).length };
}

type CreatorTemplate = { status: string; submittedAt: Date | null; createdBy: { status: string; creatorProfile: { status: string } | null } | null };
/** The templates a creator sees on their page. A live one that goes back to draft stays there, as "Not live". */
export const creatorShown = (userId: string): Prisma.TemplateWhereInput => ({
  createdById: userId,
  OR: [{ status: { in: ["PENDING_REVIEW", "REJECTED", "PUBLISHED", "ARCHIVED"] } }, { status: "DRAFT", submittedAt: { not: null } }],
});

/** For `publishBlock`. */
export const creatorTemplateSelect = { status: true, submittedAt: true, createdBy: { select: { status: true, creatorProfile: { select: { status: true } } } } } as const;

/** Why a creator's design can't be made live from the template list, or null. Our own templates are never blocked. */
export function publishBlock(t: CreatorTemplate): string | null {
  if (t.status === "PENDING_REVIEW") return "waiting in Creator review";
  if (t.status === "REJECTED") return "sent back to the creator";
  // a creator who deleted their account leaves their live templates to us
  if (t.submittedAt && t.createdBy && t.createdBy.status !== "DELETED" && t.createdBy.creatorProfile?.status !== "APPROVED") return "its creator is paused";
  return null;
}
