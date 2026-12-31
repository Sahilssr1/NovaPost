import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { stateName } from "@/lib/billing";
import { adjustCredits } from "@/lib/credits";
import { withLock } from "@/lib/lock";
import { reviewReferral } from "@/lib/referral/engine";
import { checkTargets } from "@/lib/referral/commission";
import { getReferralConfig } from "@/lib/referral/config";
import { payoutOf } from "@/lib/referral/admin";
import { approveByHand, cancelByHand, changePartner, manualCommission, moveWithdrawal, switchCode } from "@/lib/referral/partners";
import { MONTH_RE } from "@/lib/referral/rules";

const id = z.string().min(1).max(40);
const reason = z.string().trim().min(3, "Write a short reason").max(300);
const note = z.string().trim().max(300).default("");
const paise = z.number().int();

/** Everything an admin can do in Admin → Referrals & affiliates. Each step is written in the log with who did it. */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const b = await parseBody(req, z.discriminatedUnion("do", [
    z.object({ do: z.literal("review"), id, block: z.boolean(), note: reason }),
    z.object({ do: z.literal("code"), id, active: z.boolean(), note: reason }),
    z.object({ do: z.literal("credits"), userId: id, delta: paise.min(-100_000).max(100_000).refine((v) => v !== 0, "Enter a number"), note: reason }),
    z.object({ do: z.literal("partner"), id, status: z.enum(["APPROVED", "REJECTED", "SUSPENDED"]).optional(), note, customRateBps: z.number().int().min(0).max(9000).nullable().optional(), state: z.string().refine((s) => !!stateName(s), "Choose a state").nullable().optional(), district: z.string().trim().max(60).transform((v) => v || null).nullable().optional() }),
    z.object({ do: z.literal("target"), profileId: id, month: z.string().regex(MONTH_RE, "Choose a month"), metric: z.enum(["SALES", "REVENUE"]), target: paise.min(1).max(1_000_000_000), incentivePaise: paise.min(0).max(100_000_000) }),
    z.object({ do: z.literal("target-delete"), id }),
    z.object({ do: z.literal("withdrawal"), id, to: z.enum(["UNDER_REVIEW", "APPROVED", "REJECTED", "PAID"]), remarks: note, expectedPaise: paise, reference: z.string().trim().max(60).regex(/^[A-Za-z0-9/_-]*$/, "Use only letters and numbers in the reference").optional(), tdsPaise: paise.min(0).optional() }),
    z.object({ do: z.literal("payout-details"), id }),
    z.object({ do: z.literal("approve"), ids: z.array(id).min(1).max(200) }),
    z.object({ do: z.literal("cancel-commission"), id, note: reason }),
    z.object({ do: z.literal("manual-commission"), profileId: id, amountPaise: paise.min(-100_000_000).max(100_000_000).refine((v) => v !== 0, "Enter an amount"), note: reason }),
  ]));

  switch (b.do) {
    case "review":
      if (!(await reviewReferral(b.id, b.block, b.note, admin.id))) throw new HttpError(404, "Invite not found");
      return ok({ ok: true });
    case "code":
      await switchCode(admin, b.id, b.active, b.note);
      return ok({ ok: true });
    case "credits": {
      if (!(await prisma.user.count({ where: { id: b.userId, status: { not: "DELETED" } } }))) throw new HttpError(404, "User not found");
      const w = await adjustCredits(b.userId, b.delta, b.note, admin.id);
      await logActivity(admin.id, "admin.credits.adjust", "user", b.userId, { delta: b.delta, applied: w.applied, note: b.note });
      return ok(w);
    }
    case "partner": {
      const p = await changePartner(admin, b);
      return ok({ status: p.status });
    }
    case "target":
      return withLock(`target:${b.profileId}`, async () => {
        const where = { profileId_month_metric: { profileId: b.profileId, month: b.month, metric: b.metric } };
        const p = await prisma.partnerProfile.findUnique({ where: { id: b.profileId }, select: { program: true } });
        if (p?.program !== "AMBASSADOR") throw new HttpError(404, "Ambassador not found");
        const old = await prisma.partnerTarget.findUnique({ where });
        if (old && (await prisma.commission.count({ where: { key: `incentive:${old.id}`, status: { in: ["APPROVED", "PAID"] } } }))) throw new HttpError(409, "The incentive of this target is already approved, so it can't be changed.");
        const data = { target: b.target, incentivePaise: b.incentivePaise, createdById: admin.id };
        const t = await prisma.partnerTarget.upsert({ where, create: { profileId: b.profileId, month: b.month, metric: b.metric, ...data }, update: data });
        await logActivity(admin.id, "admin.partner.target", "partner", b.profileId, { month: b.month, metric: b.metric, target: b.target, incentivePaise: b.incentivePaise });
        const cfg = await getReferralConfig();
        await prisma.$transaction((tx) => checkTargets(tx, cfg, b.profileId)); // it may be reached already
        return ok({ target: t });
      });
    case "target-delete": {
      const t = await prisma.partnerTarget.findUnique({ where: { id: b.id } });
      if (!t) throw new HttpError(404, "Target not found");
      await prisma.$transaction(async (tx) => {
        const row = await tx.commission.findUnique({ where: { key: `incentive:${t.id}` } });
        if (row && (row.status === "APPROVED" || row.status === "PAID")) throw new HttpError(409, "The incentive of this target is already approved, so it can't be deleted.");
        if (row) await tx.commission.update({ where: { id: row.id }, data: { status: "REVERSED", reversedAt: new Date(), reverseReason: "ADMIN" } });
        await tx.partnerTarget.delete({ where: { id: t.id } });
        await tx.activityLog.create({ data: { userId: admin.id, action: "admin.partner.target-delete", entityType: "partner", entityId: t.profileId, meta: { month: t.month, metric: t.metric } } });
      });
      return ok({ ok: true });
    }
    case "withdrawal":
      return ok(await moveWithdrawal(admin, b));
    case "payout-details": {
      const p = await payoutOf(b.id);
      await logActivity(admin.id, "admin.withdrawal.details", "withdrawal", b.id);
      if (!p) throw new HttpError(409, "The payout details can't be read (the server's secret key was changed). Reject the request and ask the partner to enter them again.");
      return ok({ payout: p });
    }
    case "approve":
      return ok(await approveByHand(admin, b.ids));
    case "cancel-commission":
      return ok({ count: await cancelByHand(admin, b.id, b.note) });
    case "manual-commission":
      return ok({ id: (await manualCommission(admin, b)).id });
  }
});
