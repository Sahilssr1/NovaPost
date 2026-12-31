import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";

/** Links, invites, rewards and partner money. People you invited stay unnamed; full payout details are only stored encrypted. */
async function invitesOf(userId: string) {
  const mine = { where: { userId } };
  const invite = { program: true, channel: true, status: true, createdAt: true, verifiedAt: true, firstPaymentAt: true, firstDesignAt: true, successfulAt: true, reversedAt: true } as const;
  const [codes, invitedYou, youInvited, rewardCredits, milestones, planDays, partners, signals] = await Promise.all([
    prisma.referralCode.findMany({ ...mine, select: { code: true, program: true, status: true, createdAt: true, _count: { select: { clicks: true } } } }),
    prisma.referral.findUnique({ where: { referredId: userId }, select: { ...invite, code: { select: { code: true } } } }),
    prisma.referral.findMany({ where: { referrerId: userId }, select: invite }),
    prisma.creditGrant.findMany({ ...mine, select: { source: true, amount: true, remaining: true, status: true, expiresAt: true, createdAt: true } }),
    prisma.milestoneAward.findMany({ ...mine, select: { threshold: true, credits: true, premiumDays: true, status: true, awardedAt: true } }),
    prisma.premiumGrant.findMany({ ...mine, select: { source: true, days: true, status: true, startsAt: true, endsAt: true, createdAt: true } }),
    prisma.partnerProfile.findMany({
      ...mine,
      select: {
        program: true, status: true, displayName: true, phone: true, about: true, promoUrl: true, state: true, district: true, payoutHint: true, createdAt: true, approvedAt: true,
        commissions: { select: { kind: true, planName: true, grossPaise: true, rateBps: true, amountPaise: true, status: true, createdAt: true } },
        withdrawals: { select: { amountPaise: true, tdsPaise: true, status: true, payoutHint: true, reference: true, remarks: true, createdAt: true, paidAt: true } },
        targets: { select: { month: true, metric: true, target: true, incentivePaise: true } },
      },
    }),
    prisma.accountSignal.findMany({ ...mine, select: { kind: true, createdAt: true, lastSeenAt: true } }),
  ]);
  return { codes, invitedYou, youInvited, rewardCredits, milestones, planDays, partners, signals };
}

/** "Download my data" (right of access, DPDP Act s.11): everything saved about the person who is logged in, as one JSON file. */
export const GET = handler(async () => {
  const { id } = await apiUser();
  if (!rateLimit(`export:${id}`, 10, 60 * 60 * 1000).ok) throw new HttpError(429, "You've downloaded your data several times. Please try again in an hour.");
  const mine = { where: { userId: id } };
  const [account, designs, brandKits, uploads, favourites, downloads, credits, subscriptions, payments, creator, activity, invites] = await Promise.all([
    prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, locale: true, createdAt: true, lastLoginAt: true, credits: true, planCredits: true, profile: { select: { phone: true, company: true, jobRole: true, avatarUrl: true, billing: true } } } }),
    prisma.design.findMany({ ...mine, select: { id: true, title: true, format: true, width: true, height: true, shared: true, brandTemplate: true, createdAt: true, updatedAt: true, deletedAt: true, data: true } }),
    prisma.brandKit.findMany({ ...mine, omit: { userId: true } }),
    prisma.upload.findMany({ ...mine, select: { name: true, url: true, mime: true, size: true, createdAt: true } }),
    prisma.favorite.findMany({ ...mine, select: { createdAt: true, template: { select: { id: true, title: true } } } }),
    prisma.download.findMany({ ...mine, select: { designId: true, templateId: true, format: true, credits: true, createdAt: true } }),
    prisma.creditTxn.findMany({ ...mine, select: { delta: true, reason: true, note: true, balance: true, createdAt: true } }),
    prisma.subscription.findMany({ ...mine, select: { status: true, interval: true, currentPeriodStart: true, currentPeriodEnd: true, plan: { select: { name: true } } } }),
    prisma.payment.findMany({ ...mine, select: { amountPaise: true, currency: true, status: true, razorpayOrderId: true, razorpayPaymentId: true, paidAt: true, createdAt: true, invoice: { select: { number: true, data: true } } } }),
    prisma.creatorProfile.findUnique({ ...mine, include: { payouts: true, earnings: true } }),
    prisma.activityLog.findMany({ ...mine, orderBy: { createdAt: "asc" }, select: { action: true, entityType: true, entityId: true, createdAt: true } }),
    invitesOf(id),
  ]);
  await logActivity(id, "privacy.export", "user", id);
  const file = { about: "Your data on Kalavix (kalavix.in). Your password is not included: we only keep a one-way code of it.", made: new Date().toISOString(), account, brandKits, designs, uploads, favourites, downloads, credits, subscriptions, payments, creator, invites, activity };
  return new Response(JSON.stringify(file, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="my-kalavix-data.json"', "Cache-Control": "no-store" },
  });
});
