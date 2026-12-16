import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { asTier } from "./tiers";
import { appUrl } from "./site-url";
import { emailLayout, escapeHtml, sendMail } from "./mail";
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
 * Credits a creator for one charged download of their template. Rules:
 * - the template's author has an APPROVED creator profile,
 * - credits were actually charged (free re-downloads earn nothing),
 * - the downloader is not the creator and has paid Kalavix at least once (stops free-credit farming).
 * Never throws: a problem here must not break the user's download.
 */
export async function recordCreatorEarning(downloadId: string) {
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
    const amountPaise = cfg.royaltyPaise[tier] ?? 0;
    if (amountPaise <= 0) return null;
    return await prisma.creatorEarning.create({
      data: { creatorId: creator.id, templateId: t.id, downloadId: d.id, tier, amountPaise, availableAt: new Date(Date.now() + cfg.holdDays * 86_400_000) },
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
