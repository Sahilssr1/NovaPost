import "server-only";
import { randomBytes } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import { prisma } from "./db";
import { HttpError } from "./http";
import { hashPassword } from "./auth";
import { storage } from "./storage";
import { logActivity } from "./activity";
import { forgetInvoiceNames } from "./invoice";
import { openMoney } from "./referral/partners";
import { rememberWelcomeUsed } from "./welcome-credits";
import { removeSubmissionFiles, uploadsInTemplates } from "./creator-files";

const fileKey = (url?: string | null) => (url?.startsWith("/uploads/") ? url.slice("/uploads/".length) : null);

/**
 * "Delete my account" (DPDP right to erasure).
 * Removes everything the user made or uploaded (designs, uploads, brand kits, favourites, profile).
 * Payment, credit and download records are kept for tax law, but no longer carry the person's name or
 * email: the account row stays as "Deleted user" with a made-up address, so the email is free to sign
 * up again and nobody can log in to it. Signing up again gives no second set of welcome credits
 * (see lib/welcome-credits.ts).
 */
export async function deleteAccount(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true, creatorProfile: { include: { _count: { select: { payouts: true, earnings: { where: { status: "EARNED" } } } } } } },
  });
  if (!user) throw new HttpError(404, "Account not found");
  if (user.role !== "USER") throw new HttpError(403, "Staff accounts can't be deleted here. Ask the site owner to remove your staff access first.");
  if (user.creatorProfile && user.creatorProfile._count.earnings > 0)
    throw new HttpError(409, "You have creator earnings that haven't been paid yet. Contact us first so we can pay you, then delete your account.");
  if ((await openMoney(userId)) > 0)
    throw new HttpError(409, "You have commission that hasn't been paid yet. Withdraw it or contact us first, then delete your account.");
  const partners = await prisma.partnerProfile.findMany({ where: { userId }, select: { id: true, _count: { select: { withdrawals: { where: { status: "PAID" } } } } } });
  const wallet = user.credits + user.planCredits;

  const [uploads, designs] = await Promise.all([
    prisma.upload.findMany({ where: { userId }, select: { storageKey: true, url: true } }),
    prisma.design.findMany({ where: { userId }, select: { thumbnailUrl: true } }),
  ]);
  const keys = [...uploads.map((u) => u.storageKey || fileKey(u.url)), ...designs.map((d) => fileKey(d.thumbnailUrl)), fileKey(user.profile?.avatarUrl)].filter(Boolean) as string[];
  // designs still waiting for review (or sent back) go; live templates stay with Kalavix, so their pictures must stay too
  const waiting = { createdById: userId, status: { in: ["PENDING_REVIEW", "REJECTED"] }, submittedAt: { not: null } };
  const submissions = await prisma.template.findMany({ where: waiting, select: { design: true, thumbnailUrl: true } });

  await prisma.$transaction([
    ...(user.creditsInitialised ? [prisma.activityLog.create({ data: rememberWelcomeUsed(user.email) })] : []),
    prisma.template.deleteMany({ where: waiting }),
    prisma.design.deleteMany({ where: { userId } }),
    prisma.upload.deleteMany({ where: { userId } }),
    prisma.brandKit.deleteMany({ where: { userId } }),
    prisma.favorite.deleteMany({ where: { userId } }),
    prisma.passwordReset.deleteMany({ where: { userId } }),
    prisma.userProfile.deleteMany({ where: { userId } }),
    prisma.subscription.updateMany({ where: { userId, status: "ACTIVE" }, data: { status: "CANCELLED" } }),
    // a creator who was paid keeps a record for tax (TDS); otherwise the creator profile goes
    ...(user.creatorProfile
      ? user.creatorProfile._count.payouts > 0
        ? [prisma.creatorProfile.update({ where: { id: user.creatorProfile.id }, data: { status: "SUSPENDED", displayName: "Deleted creator", bio: null, portfolioUrl: null } })]
        : [prisma.creatorProfile.delete({ where: { id: user.creatorProfile.id } })]
      : []),
    // invites: the counts stay for the other person, the links stop, the signs against misuse go
    prisma.accountSignal.deleteMany({ where: { userId } }),
    prisma.referralCode.updateMany({ where: { userId }, data: { status: "SUSPENDED", statusReason: "Account deleted" } }),
    prisma.premiumGrant.updateMany({ where: { userId, status: "QUEUED" }, data: { status: "REVOKED" } }),
    prisma.creditGrant.updateMany({ where: { userId, status: "ACTIVE" }, data: { status: "EXPIRED", remaining: 0 } }),
    ...(wallet ? [prisma.creditTxn.create({ data: { userId, delta: -wallet, reason: "CLOSED", note: "Account deleted", balance: 0 } })] : []),
    // a partner who was paid keeps a record for tax (TDS); otherwise the partner profile goes
    ...partners.map((p) =>
      p._count.withdrawals > 0
        ? prisma.partnerProfile.update({ where: { id: p.id }, data: { status: "SUSPENDED", displayName: "Deleted partner", phone: null, about: null, promoUrl: null } })
        : prisma.partnerProfile.delete({ where: { id: p.id } }),
    ),
    prisma.user.update({
      where: { id: userId },
      data: {
        email: `deleted+${userId}@deleted.kalavix.invalid`,
        name: "Deleted user",
        passwordHash: await hashPassword(randomBytes(32).toString("base64url")),
        status: "DELETED",
        credits: 0,
        planCredits: 0,
        sessionsValidAfter: new Date(),
      },
    }),
  ]);

  await forgetInvoiceNames(userId);

  // files last (the database is the source of truth; a missing file is harmless)
  const keep = await uploadsInTemplates(userId);
  await Promise.all([...keys.filter((k) => !keep.has(k)).map((k) => storage.remove(k).catch(() => undefined)), ...submissions.map(removeSubmissionFiles)]);
  if (![...keep.keys()].some((k) => k.startsWith(`users/${userId}/`))) {
    const folder = path.join(process.cwd(), "public", "uploads", "users", userId);
    await rm(folder, { recursive: true, force: true }).catch(() => undefined);
  }
  await logActivity(userId, "user.deleted", "user", userId);
}
