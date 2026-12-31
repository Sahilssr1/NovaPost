import "server-only";
import type { Prisma, Referral } from "@prisma/client";
import { prisma } from "../db";
import { withLock } from "../lock";
import { indiaMonth, indiaToday } from "../india-time";
import { rupees } from "../creator-rules";
import { mailTeam } from "../creators";
import { mailbox } from "../welcome-credits";
import { getReferralConfig } from "./config";
import { cleanChannel, cleanCode, type ReferralConfig } from "./rules";
import { addFlags, forgetOldSignals, savePayer, signalFlags, type Flag } from "./signals";
import { codesForAll } from "./codes";
import { expireLot, giveCredits, takeBackReward } from "./lots";
import { givePremium, startPremium, takeBackPremium } from "./premium";
import { addCommissions, approvalBlock, approve, audit, checkTargets, holdForDispute, reducePartly, restoreAfterFraud, reverseCommissions, validPayments, VALID_SALE } from "./commission";
import { mailUser } from "./mail";

/**
 * What happens to an invite. `settle` looks at what is true in the database and brings the invite, its rewards and its commission in
 * line with it. It can run any number of times: rewards, commissions and reversals have a unique key each, so nothing counts twice.
 * The other parts of the site only report that something happened (paid, first design, email checked, refunded).
 * A problem here never breaks a sign-up, a payment or a refund; the hourly sweep picks up what was missed.
 */
type Tx = Prisma.TransactionClient;
type Mail = Parameters<typeof mailUser>;

/* ---------- sign-up ---------- */

export type Invite = { code: string; channel: string | null; at: number };
export const REF_COOKIE = "kx_ref";
/** "CODE|channel|time", as kept in the cookie, the sign-up code row and the Google cookie. */
export const packInvite = (i: Invite) => `${i.code}|${i.channel ?? ""}|${i.at}`;
export function readInvite(v: string | null | undefined): Invite | null {
  const [c, ch, at] = (v ?? "").split("|");
  const code = cleanCode(c);
  return code ? { code, channel: cleanChannel(ch), at: Number(at) || Date.now() } : null;
}
/** A code typed in the form counts before the link that was opened. */
export function inviteFrom(typed: unknown, cookie: string | null | undefined): Invite | null {
  const saved = readInvite(cookie);
  const code = cleanCode(typed);
  if (code) return { code, channel: saved?.code === code ? saved.channel : null, at: Date.now() };
  return saved;
}

/** An active code of someone who may invite; null otherwise. */
export async function usableCode(code: string, cfg: ReferralConfig) {
  const c = await prisma.referralCode.findUnique({ where: { code }, include: { user: { select: { id: true, name: true, email: true, status: true } } } });
  if (!c || c.status !== "ACTIVE" || c.user.status !== "ACTIVE") return null;
  if (c.program === "REFER") return cfg.refer.enabled ? c : null;
  const p = await prisma.partnerProfile.findUnique({ where: { userId_program: { userId: c.userId, program: c.program } }, select: { status: true } });
  return p?.status === "APPROVED" ? c : null;
}

/** Ties a new account to the person who invited it. Call once, right after the account was made. Never throws. */
export async function attachInvite(user: { id: string; email: string }, invite: Invite | null, how: { verified: boolean; repeat: boolean }) {
  if (!invite) return;
  try {
    const cfg = await getReferralConfig();
    if (invite.at < Date.now() - cfg.attributionDays * 86_400_000) return;
    const code = await usableCode(invite.code, cfg);
    if (!code || code.userId === user.id) return;
    const a = mailbox(user.email), b = mailbox(code.user.email);
    const flags: Flag[] = [];
    if (a.box === b.box && a.hosts[0] === b.hosts[0]) flags.push({ code: "SAME_MAILBOX" });
    if (how.repeat) flags.push({ code: "REPEAT_SIGNUP" });
    const blocked = flags.length > 0;
    if ((await prisma.referral.count({ where: { codeId: code.id, createdAt: { gte: indiaToday() } } })) >= cfg.fraud.dailySignupsPerCode) flags.push({ code: "BURST" });
    const r = await prisma.referral.create({
      data: {
        referredId: user.id, referrerId: code.userId, codeId: code.id, program: code.program, channel: invite.channel, verifiedAt: how.verified ? new Date() : null,
        flags: flags as unknown as Prisma.InputJsonValue, risk: blocked ? 100 : flags.length ? 50 : 0,
        ...(blocked ? { status: "BLOCKED", review: "BLOCKED" } : flags.length ? { review: "FLAGGED" } : {}),
      },
    });
    await prisma.activityLog.create({ data: { userId: user.id, action: "referral.attached", entityType: "referral", entityId: r.id, meta: { program: code.program, code: code.code, blocked } } });
    if (!blocked) await addFlags(r.id, await signalFlags(user.id, code.userId));
  } catch (e) {
    console.error("[referral] invite not saved:", (e as Error).message);
  }
}

/* ---------- the one place where an invite moves on ---------- */

/** Looks at the payer of new payments of both people, then at all signs. */
async function check(r: Referral) {
  if (r.status === "BLOCKED" || r.review === "BLOCKED") return;
  const news = await prisma.payment.findMany({ where: { userId: r.referredId, status: "PAID", razorpayPaymentId: { not: null } }, orderBy: { paidAt: "desc" }, take: 3 });
  if (!news.length) return;
  const known = await prisma.commission.count({ where: { paymentId: { in: news.map((p) => p.id) } } });
  if (known < news.length && r.firstPaymentId !== news[0].id) {
    for (const p of news) await savePayer(r.referredId, p.razorpayPaymentId);
    if (!(await prisma.accountSignal.count({ where: { userId: r.referrerId, kind: "PAYER" } }))) {
      const own = await prisma.payment.findMany({ where: { userId: r.referrerId, status: { in: ["PAID", "REFUNDED"] }, razorpayPaymentId: { not: null } }, orderBy: { paidAt: "desc" }, take: 2 });
      for (const p of own) await savePayer(r.referrerId, p.razorpayPaymentId);
    }
  }
  await addFlags(r.id, await signalFlags(r.referredId, r.referrerId));
}

export async function settle(referralId: string) {
  return withLock(`referral:${referralId}`, async () => {
    const first = await prisma.referral.findUnique({ where: { id: referralId } });
    if (!first || first.status === "BLOCKED") return;
    await check(first);
    const cfg = await getReferralConfig();
    const mails: Mail[] = [];
    await prisma.$transaction(async (tx) => {
      const r = await tx.referral.findUnique({ where: { id: referralId }, include: { code: true, referred: { select: { status: true } }, referrer: { select: { status: true } } } });
      if (!r || r.status === "BLOCKED" || r.review === "BLOCKED") return;
      const refer = r.program === "REFER";
      const min = refer ? cfg.refer.minPaymentPaise : 1;
      const pay = (await validPayments(tx, r.referredId)).find((p) => p.paise >= min && (refer || p.planId)) ?? null;
      const design = r.firstDesignAt ? null : await tx.design.findFirst({ where: { userId: r.referredId }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
      const facts = { firstPaymentId: pay?.id ?? null, firstPaymentAt: pay ? (pay.paidAt ?? pay.createdAt) : null, firstDesignAt: r.firstDesignAt ?? design?.createdAt ?? null };
      const now = Object.assign(r, facts);
      await tx.referral.update({ where: { id: r.id }, data: facts });

      if (!refer) {
        const made = await addCommissions(tx, cfg, now);
        const profile = await tx.partnerProfile.findUnique({ where: { userId_program: { userId: r.referrerId, program: r.program } }, select: { id: true } });
        const sold = profile && (await tx.commission.count({ where: { ...VALID_SALE, referralId: r.id } }));
        if (sold && r.status !== "SUCCESSFUL") await tx.referral.update({ where: { id: r.id }, data: { status: "SUCCESSFUL", successfulAt: new Date(), reversedAt: null, reverseReason: null } });
        if (profile) await checkTargets(tx, cfg, profile.id);
        for (const c of made) mails.push([r.referrerId, `New commission: ${rupees(c.amountPaise)}`, [`A customer you invited bought ${c.planName ?? "a plan"}. Your commission is ${rupees(c.amountPaise)}.`, `It is pending until the refund time is over. After that you can withdraw it.`], r.program as "AFFILIATE" | "AMBASSADOR"]);
        return;
      }

      const done = r.verifiedAt && pay && facts.firstDesignAt && r.review !== "FLAGGED" && r.code.status === "ACTIVE" && r.referrer.status === "ACTIVE" && r.referred.status === "ACTIVE";
      if (!done) return;
      const flipped = await tx.referral.updateMany({ where: { id: r.id, status: { in: ["PENDING", "REVERSED"] } }, data: { status: "SUCCESSFUL", successfulAt: new Date(), reversedAt: null, reverseReason: null } });
      if (!flipped.count) return;
      const days = cfg.refer.creditExpiryDays;
      const mine = await giveCredits(tx, { key: `referral:${r.id}:referrer`, userId: r.referrerId, source: "REFERRER", amount: cfg.refer.referrerCredits, reason: "REFERRAL", note: "Friend joined with your link", expiryDays: days });
      const friend = await giveCredits(tx, { key: `referral:${r.id}:friend`, userId: r.referredId, source: "FRIEND", amount: cfg.refer.friendCredits, reason: "REFERRAL", note: "Welcome reward for joining with an invite", expiryDays: days });
      await audit(tx, "referral.successful", r.id, { paymentId: pay.id, referrerCredits: mine, friendCredits: friend }, r.referrerId, "referral");
      if (mine) mails.push([r.referrerId, `You earned ${mine} credits`, [`A friend you invited has joined, paid and made a first design. ${mine} credits are in your wallet.`], "REFER"]);
      if (friend) mails.push([r.referredId, `You got ${friend} free credits`, [`You joined with a friend's invite and finished all three steps. ${friend} credits are in your wallet.`], "REFER"]);
      await milestones(tx, cfg, r.referrerId, mails);
    });
    for (const m of mails) mailUser(...m);
  });
}

/** Gives every milestone that is reached and wasn't given yet. */
async function milestones(tx: Tx, cfg: ReferralConfig, userId: string, mails: Mail[]) {
  const count = await tx.referral.count({ where: { referrerId: userId, program: "REFER", status: "SUCCESSFUL" } });
  const have = await tx.milestoneAward.findMany({ where: { userId } });
  for (const m of cfg.refer.milestones) {
    const old = have.find((a) => a.milestoneId === m.id);
    if (m.count > count || old?.status === "AWARDED") continue;
    const credits = m.included ? 0 : m.credits;
    const data = { threshold: m.count, credits, premiumDays: m.premiumDays, ambassador: m.ambassador, status: "AWARDED", revokedAt: null };
    await tx.milestoneAward.upsert({ where: { userId_milestoneId: { userId, milestoneId: m.id } }, create: { userId, milestoneId: m.id, ...data }, update: { status: "AWARDED", revokedAt: null } });
    const key = `ms:${userId}:${m.id}`;
    if (credits) await giveCredits(tx, { key, userId, source: "MILESTONE", amount: credits, reason: "MILESTONE", note: `Milestone: ${m.count} referrals`, expiryDays: cfg.refer.creditExpiryDays });
    if (m.premiumDays) await givePremium(tx, { key, userId, planCode: cfg.refer.premiumPlan, days: m.premiumDays, source: "MILESTONE" });
    await audit(tx, "referral.milestone", m.id, { count: m.count, credits, premiumDays: m.premiumDays, ambassador: m.ambassador }, userId, "milestone");
    const what = [credits && `${credits} bonus credits`, m.premiumDays && `${m.premiumDays} days of Premium`, m.ambassador && "you can now apply to become a Kalavix Ambassador"].filter(Boolean).join(" and ");
    if (what && !old) mails.push([userId, `Milestone reached: ${m.count} referrals`, [`${m.count} friends finished all three steps. Your reward: ${what}.`], "REFER"]);
  }
}

/** Gives milestones that were added or lowered in the settings after someone had already reached them. */
export async function catchUpMilestones(userId: string) {
  const cfg = await getReferralConfig();
  const mails: Mail[] = [];
  await prisma.$transaction((tx) => milestones(tx, cfg, userId, mails));
  for (const m of mails) mailUser(...m);
}

/* ---------- something happened ---------- */

const quiet = async (what: string, fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch (e) {
    console.error(`[referral] ${what}:`, (e as Error).message);
  }
};
const referralOf = (userId: string) => prisma.referral.findUnique({ where: { referredId: userId }, select: { id: true, status: true, verifiedAt: true, firstDesignAt: true } });

/** A payment arrived, a design was made, …: moves this customer's invite on. Waiting reward days may start as well. */
export const onChange = (userId: string) =>
  quiet("invite not updated", async () => {
    const r = await referralOf(userId);
    if (r && r.status !== "BLOCKED") await settle(r.id);
    await startWaiting(userId);
  });

export const onDesign = (userId: string) =>
  quiet("first design not noted", async () => {
    const r = await referralOf(userId);
    if (r && r.status !== "BLOCKED" && !r.firstDesignAt) await settle(r.id);
  });

export const onVerified = (userId: string) =>
  quiet("checked email not noted", async () => {
    const r = await referralOf(userId);
    if (!r || r.verifiedAt) return;
    await prisma.referral.update({ where: { id: r.id }, data: { verifiedAt: new Date() } });
    await settle(r.id);
  });

export async function startWaiting(userId: string) {
  if (await prisma.premiumGrant.count({ where: { userId, status: "QUEUED", daysLeft: { gt: 0 } } })) await prisma.$transaction((tx) => startPremium(tx, userId));
}

export type ReversalReason = "REFUND" | "CHARGEBACK" | "CANCELLED";

/** A payment no longer counts: takes back its commission, and the reward it unlocked when no other payment is left. Counts once per payment. */
export async function reversePayment(paymentId: string, reason: ReversalReason) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { user: { select: { referredBy: { select: { id: true } } } } } });
  const id = payment?.user.referredBy?.id;
  if (!payment || !id) return;
  await withLock(`referral:${id}`, async () => {
    const cfg = await getReferralConfig();
    await prisma.$transaction(async (tx) => {
      const key = `full:${payment.id}`;
      if (await tx.reversal.findUnique({ where: { key } })) return;
      const reference = payment.razorpayPaymentId ?? payment.id;
      const row = await tx.reversal.create({ data: { key, paymentId: payment.id, reference, referralId: id, reason } });
      const r = await tx.referral.findUniqueOrThrow({ where: { id } });
      const commissionPaise = await reverseCommissions(tx, { paymentId: payment.id }, reason);
      let took = { creditsDue: 0, creditsTaken: 0, premiumDays: 0 };
      if (r.program === "REFER") {
        const left = (await validPayments(tx, r.referredId)).some((p) => p.paise >= cfg.refer.minPaymentPaise);
        if (r.status === "SUCCESSFUL" && !left) took = await undoReferral(tx, cfg, r, reason);
      } else {
        const sales = await tx.commission.count({ where: { ...VALID_SALE, referralId: r.id } });
        if (r.status === "SUCCESSFUL" && !sales) await tx.referral.update({ where: { id: r.id }, data: { status: "REVERSED", reversedAt: new Date(), reverseReason: reason } });
        const profile = await tx.partnerProfile.findUnique({ where: { userId_program: { userId: r.referrerId, program: r.program } }, select: { id: true } });
        if (profile) await checkTargets(tx, cfg, profile.id);
      }
      await tx.reversal.update({ where: { id: row.id }, data: { commissionPaise, ...took } });
      await audit(tx, "referral.reversal", row.id, { reason, reference, paymentId: payment.id, commissionPaise, ...took }, r.referrerId, "reversal");
    });
  });
  await settle(id); // the first payment on record may be another one now
}

/** Takes the rewards of one invite back, as far as the settings say so and as far as they weren't used. */
async function undoReferral(tx: Tx, cfg: ReferralConfig, r: Referral, reason: string) {
  await tx.referral.update({ where: { id: r.id }, data: { status: "REVERSED", reversedAt: new Date(), reverseReason: reason } });
  const out = { creditsDue: 0, creditsTaken: 0, premiumDays: 0 };
  const add = (x: { due: number; taken: number }) => ((out.creditsDue += x.due), (out.creditsTaken += x.taken));
  const why = "Taken back: the payment behind this reward was cancelled";
  if (cfg.reversal.credits === "TAKE_BACK") for (const who of ["referrer", "friend"]) add(await takeBackReward(tx, `referral:${r.id}:${who}`, why));
  if (cfg.reversal.milestones === "TAKE_BACK") {
    const count = await tx.referral.count({ where: { referrerId: r.referrerId, program: "REFER", status: "SUCCESSFUL" } });
    const lost = await tx.milestoneAward.findMany({ where: { userId: r.referrerId, status: "AWARDED", threshold: { gt: count } } });
    for (const a of lost) {
      const key = `ms:${r.referrerId}:${a.milestoneId}`;
      add(await takeBackReward(tx, key, why));
      out.premiumDays += await takeBackPremium(tx, key);
      await tx.milestoneAward.update({ where: { id: a.id }, data: { status: "REVOKED", revokedAt: new Date() } });
    }
  }
  return out;
}

export async function partRefund(paymentId: string, refundedPaise: number) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { user: { select: { referredBy: { select: { id: true } } } } } });
  const id = payment?.user.referredBy?.id;
  if (!payment || !id || refundedPaise <= 0) return;
  await withLock(`referral:${id}`, async () => {
    const cfg = await getReferralConfig();
    await prisma.$transaction(async (tx) => {
      const before = await tx.reversal.findMany({ where: { paymentId: payment.id }, select: { key: true } });
      if (before.some((b) => b.key.startsWith("full:") || Number(b.key.split(":")[2]) >= refundedPaise)) return;
      const reference = payment.razorpayPaymentId ?? payment.id;
      const row = await tx.reversal.create({ data: { key: `part:${payment.id}:${refundedPaise}`, paymentId: payment.id, reference, referralId: id, reason: "PARTIAL_REFUND" } });
      const commissionPaise = await reducePartly(tx, cfg, payment, refundedPaise);
      const r = await tx.referral.findUniqueOrThrow({ where: { id } });
      let took = { creditsDue: 0, creditsTaken: 0, premiumDays: 0 };
      // what is left of the payment may be too small to count
      if (r.program === "REFER" && r.status === "SUCCESSFUL" && !(await validPayments(tx, r.referredId)).some((p) => p.paise >= cfg.refer.minPaymentPaise)) took = await undoReferral(tx, cfg, r, "PARTIAL_REFUND");
      await tx.reversal.update({ where: { id: row.id }, data: { commissionPaise, ...took } });
      await audit(tx, "referral.reversal", row.id, { reason: "PARTIAL_REFUND", reference, refundedPaise, commissionPaise, ...took }, r.referrerId, "reversal");
      const profile = r.program === "REFER" ? null : await tx.partnerProfile.findUnique({ where: { userId_program: { userId: r.referrerId, program: r.program } }, select: { id: true } });
      if (profile) await checkTargets(tx, cfg, profile.id);
    });
  });
}

export const onRefund = (paymentId: string, reason: ReversalReason = "REFUND") => quiet("refund not worked through", () => reversePayment(paymentId, reason));
export const onPartRefund = (paymentId: string, refundedPaise: number) => quiet("part refund not worked through", () => partRefund(paymentId, refundedPaise));

/** A customer disputes a payment at their bank. */
export const onDispute = (razorpayPaymentId: string, open: boolean) =>
  quiet("dispute not noted", async () => {
    const p = await prisma.payment.findUnique({ where: { razorpayPaymentId } });
    if (!p) return;
    await prisma.$transaction((tx) => holdForDispute(tx, p.id, open));
    if (open) await mailTeam("A payment is disputed", "A customer disputes a payment", [`Payment ${razorpayPaymentId}: answer the dispute in the Razorpay dashboard. A commission for it waits until the dispute is closed.`], "Admin → Referrals & affiliates");
  });

/** An admin ended a plan that was paid for. */
export const onAdminCancel = (userId: string, planId: string) =>
  quiet("cancelled plan not worked through", async () => {
    if ((await getReferralConfig()).reversal.onAdminCancel !== "REVERSE") return;
    const now = new Date();
    const list = await prisma.payment.findMany({ where: { userId, planId, status: "PAID", periodEnd: { gt: now } }, select: { id: true } });
    for (const p of list) await reversePayment(p.id, "CANCELLED");
  });

/* ---------- an admin decided about a flagged invite ---------- */

export async function reviewReferral(id: string, block: boolean, note: string, adminId: string) {
  const done = await withLock(`referral:${id}`, async () => {
    const cfg = await getReferralConfig();
    return prisma.$transaction(async (tx) => {
      const r = await tx.referral.findUnique({ where: { id } });
      if (!r) return false;
      const seen = { reviewNote: note, reviewedById: adminId, reviewedAt: new Date() };
      if (block) {
        const commissionPaise = await reverseCommissions(tx, { referralId: id }, "FRAUD");
        const took = r.program === "REFER" && r.status === "SUCCESSFUL" ? await undoReferral(tx, { ...cfg, reversal: { ...cfg.reversal, credits: "TAKE_BACK", milestones: "TAKE_BACK" } }, r, "FRAUD") : null;
        await tx.referral.update({ where: { id }, data: { ...seen, review: "BLOCKED", status: "BLOCKED" } });
        await audit(tx, "admin.referral.block", id, { note, commissionPaise, ...took }, adminId, "referral");
      } else {
        await tx.referral.update({ where: { id }, data: { ...seen, review: "CLEARED", ...(r.status === "BLOCKED" ? { status: "PENDING", reversedAt: null, reverseReason: null } : {}) } });
        if (r.status === "BLOCKED") await restoreAfterFraud(tx, id);
        await audit(tx, "admin.referral.clear", id, { note }, adminId, "referral");
      }
      if (r.program !== "REFER") {
        const profile = await tx.partnerProfile.findUnique({ where: { userId_program: { userId: r.referrerId, program: r.program } }, select: { id: true } });
        if (profile) await checkTargets(tx, cfg, profile.id);
      }
      return true;
    });
  });
  if (done && !block) await settle(id);
  return done;
}

/* ---------- time passes ---------- */

/** Approves what has waited long enough. Also called when a partner opens the dashboard. */
export async function approveDue(profileId?: string) {
  const cfg = await getReferralConfig();
  const due = { status: "PENDING", approveAt: { lte: new Date() }, holdReason: null, ...(profileId ? { profileId } : {}) };
  if (!(await prisma.commission.count({ where: due }))) return 0;
  return prisma.$transaction(async (tx) => {
    const rows = await tx.commission.findMany({ where: due, take: 1000 });
    for (const id of new Set(rows.filter((r) => r.kind === "INCENTIVE").map((r) => r.profileId))) await checkTargets(tx, cfg, id);
    let n = 0;
    for (const row of rows) {
      const c = await tx.commission.findUniqueOrThrow({ where: { id: row.id } });
      if ((!cfg.commission.autoApprove && c.amountPaise > 0) || (await approvalBlock(tx, c))) continue;
      await approve(tx, c);
      n++;
    }
    return n;
  });
}

export async function expireCredits(userId?: string) {
  const old = await prisma.creditGrant.findMany({ where: { status: "ACTIVE", expiresAt: { lte: new Date() }, ...(userId ? { userId } : {}) }, select: { id: true }, take: 1000 });
  for (const g of old) await prisma.$transaction((tx) => expireLot(tx, g.id));
  return old.length;
}

/** Hourly: does what time brings, and repairs what a restart or an error left undone. */
export async function sweep() {
  await quiet("codes not made", () => codesForAll());
  // refunds first, so a refunded payment never earns anything below
  await quiet("refunds not checked", async () => {
    const refunded = await prisma.payment.findMany({ where: { status: "REFUNDED", user: { referredBy: { isNot: null } } }, select: { id: true } });
    const known = new Set((await prisma.reversal.findMany({ where: { key: { startsWith: "full:" } }, select: { paymentId: true } })).map((x) => x.paymentId));
    for (const p of refunded) if (!known.has(p.id)) await onRefund(p.id);
  });
  await quiet("invites not checked", async () => {
    const recent = new Date(Date.now() - 3 * 86_400_000);
    const open = await prisma.referral.findMany({
      where: { status: { in: ["PENDING", "SUCCESSFUL", "REVERSED"] }, referred: { payments: { some: { status: "PAID" } } }, OR: [{ status: "PENDING", program: "REFER" }, { firstPaymentId: null }, { referred: { payments: { some: { status: "PAID", updatedAt: { gte: recent } } } } }] },
      select: { id: true },
      take: 2000,
    });
    for (const r of open) await quiet("invite not updated", () => settle(r.id));
  });
  await quiet("targets not checked", async () => {
    const cfg = await getReferralConfig();
    const open = await prisma.partnerTarget.findMany({ where: { month: { gte: indiaMonth(Date.now() - 40 * 86_400_000) } }, distinct: ["profileId"], select: { profileId: true } });
    for (const t of open) await prisma.$transaction((tx) => checkTargets(tx, cfg, t.profileId));
  });
  await quiet("commission not approved", () => approveDue());
  await quiet("credits not expired", () => expireCredits());
  await quiet("reward days not started", async () => {
    const waiting = await prisma.premiumGrant.findMany({ where: { status: "QUEUED", daysLeft: { gt: 0 } }, distinct: ["userId"], select: { userId: true } });
    for (const w of waiting) await startWaiting(w.userId);
  });
  await quiet("old signals not deleted", () => forgetOldSignals());
}
