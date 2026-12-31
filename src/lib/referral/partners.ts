import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PartnerProfile } from "@prisma/client";
import type { output } from "zod";
import { prisma } from "../db";
import { HttpError } from "../http";
import { rupees } from "../creator-rules";
import { mailTeam } from "../creators";
import { withLock } from "../lock";
import { stateName } from "../billing";
import { getReferralConfig } from "./config";
import { ensureCode } from "./codes";
import { codeOf, payoutHash, payoutHint, sealPayout } from "./secret";
import { approve, approvalBlock, audit, OPEN_WITHDRAWAL, VALID_SALE } from "./commission";
import { approveDue, settle } from "./engine";
import { mailUser } from "./mail";
import { PROGRAM_NAME, type PartnerProgram, type Payout, type applyPartnerSchema } from "./rules";

/** Applications, payout details and withdrawals of affiliate partners and ambassadors. */
type Tx = Prisma.TransactionClient;
const clash = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/* ---------- balance ---------- */

export type Balance = { pending: number; approved: number; available: number; held: number; requested: number; withdrawn: number };

/** pending: refund time still running · approved: all that is approved and not paid yet · available: the part that can be asked for now. */
export async function balancesOf(profileIds: string[], tx: Tx = prisma): Promise<Record<string, Balance>> {
  const out: Record<string, Balance> = Object.fromEntries(profileIds.map((id) => [id, { pending: 0, approved: 0, available: 0, held: 0, requested: 0, withdrawn: 0 }]));
  if (!profileIds.length) return out;
  const rows = await tx.commission.groupBy({ by: ["profileId", "status", "holdReason", "withdrawalId"], where: { profileId: { in: profileIds }, status: { in: ["PENDING", "APPROVED"] } }, _sum: { amountPaise: true } });
  for (const r of rows) {
    const b = out[r.profileId], n = r._sum.amountPaise ?? 0;
    if (r.status === "PENDING") b.pending += n;
    else {
      b.approved += n;
      if (r.withdrawalId) b.requested += n;
      else if (r.holdReason) b.held += n;
      else b.available += n;
    }
  }
  const paid = await tx.withdrawal.groupBy({ by: ["profileId"], where: { profileId: { in: profileIds }, status: "PAID" }, _sum: { amountPaise: true } });
  for (const p of paid) out[p.profileId].withdrawn = p._sum.amountPaise ?? 0;
  return out;
}
export const salesOf = async (profileId: string) => (await prisma.commission.findMany({ where: { ...VALID_SALE, profileId }, distinct: ["referralId"], select: { id: true } })).length;

/* ---------- applying ---------- */

export const partnerOf = (userId: string, program: PartnerProgram) => prisma.partnerProfile.findUnique({ where: { userId_program: { userId, program } } });

/** People who reached the milestone, or sold enough as an affiliate, are invited to become an ambassador. */
export async function ambassadorEligible(userId: string) {
  const cfg = await getReferralConfig();
  if (await prisma.milestoneAward.count({ where: { userId, ambassador: true, status: "AWARDED" } })) return true;
  const affiliate = await partnerOf(userId, "AFFILIATE");
  return !!affiliate && affiliate.status === "APPROVED" && (await salesOf(affiliate.id)) >= cfg.ambassador.eligibleSales;
}

export async function apply(userId: string, input: output<typeof applyPartnerSchema>) {
  const cfg = await getReferralConfig();
  const program = input.program;
  if (!(program === "AFFILIATE" ? cfg.affiliate.open : cfg.ambassador.open)) throw new HttpError(403, "New applications are closed right now.");
  if (program === "AMBASSADOR" && cfg.ambassador.eligibleOnly && !(await ambassadorEligible(userId))) throw new HttpError(403, "You can apply after you reach the ambassador milestone.");
  return withLock(`partner:${userId}`, async () => {
    const have = await partnerOf(userId, program);
    if (have && have.status !== "REJECTED") throw new HttpError(409, have.status === "PENDING" ? "Your application is already being checked." : "You are already in this programme.");
    const data = {
      displayName: input.displayName, about: input.about, promoUrl: input.promoUrl || null, phone: input.phone || null, status: "PENDING", reviewNote: null,
      ...(input.program === "AMBASSADOR" ? { state: input.state, district: input.district } : {}),
    };
    const p = await prisma.$transaction(async (tx) => {
      const row = await tx.partnerProfile.upsert({ where: { userId_program: { userId, program } }, create: { userId, program, ...data }, update: data });
      await audit(tx, "partner.apply", row.id, { program, terms: true }, userId, "partner");
      return row;
    });
    void mailTeam(`New ${PROGRAM_NAME[program]} application`, `${p.displayName} wants to join`, [`Programme: ${PROGRAM_NAME[program]}.`, ...(p.district ? [`District: ${p.district}, ${stateName(p.state ?? "")}.`] : [])], "Admin → Referrals & affiliates").catch(() => undefined);
    return p;
  });
}

export async function savePayout(userId: string, program: PartnerProgram, payout: Payout) {
  const p = await partnerOf(userId, program);
  if (!p || p.status !== "APPROVED") throw new HttpError(403, "You can add payout details after you are approved.");
  const hint = payoutHint(payout);
  await prisma.$transaction(async (tx) => {
    await tx.partnerProfile.update({ where: { id: p.id }, data: { payoutMethod: payout.method, payoutData: sealPayout(payout), payoutHint: hint, payoutHash: payoutHash(payout), panHash: codeOf("pan", payout.pan) } });
    await audit(tx, "partner.payout-details", p.id, { method: payout.method, hint }, userId, "partner");
  });
  mailUser(userId, "Your payout details were changed", [`Your ${PROGRAM_NAME[program]} payouts now go to: ${hint}.`, "If this wasn't you, change your password and write to us right away."], program);
  return hint;
}

/* ---------- withdrawals ---------- */

const step = (status: string, by: string, note?: string | null) => ({ at: new Date().toISOString(), status, by, note: note ?? null });

/** Asks for everything that is available. The unique openKey and the row check make a second request at the same moment impossible. */
export async function requestWithdrawal(userId: string, program: PartnerProgram) {
  const cfg = await getReferralConfig();
  const p = await partnerOf(userId, program);
  if (!p || p.status !== "APPROVED") throw new HttpError(403, "Withdrawals are only for approved partners.");
  if (!cfg.payout.open) throw new HttpError(403, "Withdrawals are paused for a short time. Your balance is safe.");
  if (!p.payoutData || !p.payoutHint) throw new HttpError(428, "Add your payout details first.", "PAYOUT_DETAILS");
  await approveDue(p.id);
  try {
    const w = await prisma.$transaction(async (tx) => {
      if (await tx.withdrawal.count({ where: { openKey: p.id } })) throw new HttpError(409, "You already have an open withdrawal.");
      const rows = await tx.commission.findMany({ where: { profileId: p.id, status: "APPROVED", withdrawalId: null, holdReason: null }, select: { id: true, amountPaise: true } });
      const amountPaise = rows.reduce((n, r) => n + r.amountPaise, 0);
      if (amountPaise < cfg.payout.minPaise) throw new HttpError(422, `You can withdraw from ${rupees(cfg.payout.minPaise)}. You have ${rupees(Math.max(0, amountPaise))} available.`);
      const row = await tx.withdrawal.create({ data: { profileId: p.id, openKey: p.id, amountPaise, payoutData: p.payoutData!, payoutHint: p.payoutHint!, history: [step("PENDING", "partner")] } });
      for (let i = 0; i < rows.length; i += 500) {
        const part = rows.slice(i, i + 500);
        const got = await tx.commission.updateMany({ where: { id: { in: part.map((r) => r.id) }, status: "APPROVED", withdrawalId: null }, data: { withdrawalId: row.id } });
        if (got.count !== part.length) throw new HttpError(409, "Your balance just changed. Please try again.");
      }
      await audit(tx, "withdrawal.request", row.id, { amountPaise, rows: rows.length }, userId, "withdrawal");
      return row;
    });
    void mailTeam("New withdrawal request", `${p.displayName} asks for ${rupees(w.amountPaise)}`, [`Programme: ${PROGRAM_NAME[program]}.`], "Admin → Referrals & affiliates → Withdrawals").catch(() => undefined);
    return w;
  } catch (e) {
    if (clash(e)) throw new HttpError(409, "You already have an open withdrawal.");
    throw e;
  }
}

const NEXT: Record<string, string[]> = { PENDING: ["UNDER_REVIEW", "APPROVED", "REJECTED"], UNDER_REVIEW: ["APPROVED", "REJECTED"], APPROVED: ["PAID", "REJECTED"] };
export type WithdrawalStep = { id: string; to: "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "PAID"; remarks: string; expectedPaise: number; reference?: string; tdsPaise?: number };

export async function moveWithdrawal(admin: { id: string; name: string }, s: WithdrawalStep) {
  const reference = s.reference?.trim().toUpperCase() || null;
  if (s.to === "REJECTED" && s.remarks.length < 3) throw new HttpError(422, "Write why it is rejected. The partner sees this.");
  if (s.to === "PAID" && !reference) throw new HttpError(422, "Enter the UPI or bank reference number (UTR).");
  try {
    const w = await prisma.$transaction(async (tx) => {
      const w = await tx.withdrawal.findUnique({ where: { id: s.id }, include: { profile: { include: { user: { select: { status: true } } } } } });
      if (!w) throw new HttpError(404, "Withdrawal not found");
      if (!NEXT[w.status]?.includes(s.to)) throw new HttpError(409, "This withdrawal was already changed. Reload the page.");
      if (w.amountPaise !== s.expectedPaise) throw new HttpError(409, `The amount changed to ${rupees(w.amountPaise)} because a payment was refunded. Reload the page and check it again.`);
      if (s.to !== "REJECTED" && (w.profile.status !== "APPROVED" || w.profile.user.status !== "ACTIVE")) throw new HttpError(409, "This partner is suspended, so nothing can be paid. Reject the request or activate the partner first.");
      if (s.to === "PAID" && w.profile.userId === admin.id) throw new HttpError(403, "You can't pay your own withdrawal. Another admin has to do it.");
      const tds = s.to === "PAID" ? (s.tdsPaise ?? 0) : 0;
      if (tds < 0 || tds >= w.amountPaise) throw new HttpError(422, "The tax must be less than the amount.");
      const sum = (await tx.commission.aggregate({ where: { withdrawalId: w.id, status: "APPROVED" }, _sum: { amountPaise: true } }))._sum.amountPaise ?? 0;
      if (s.to !== "REJECTED" && sum !== w.amountPaise) throw new HttpError(409, "The amount doesn't match its transactions. Reject the request; the partner can ask again.");
      const closed = s.to === "PAID" || s.to === "REJECTED";
      const now = new Date();
      const done = await tx.withdrawal.updateMany({
        where: { id: w.id, status: w.status },
        data: {
          status: s.to, ...(s.remarks ? { remarks: s.remarks } : {}), ...(closed ? { openKey: null } : {}), ...(s.to === "PAID" ? { reference, tdsPaise: tds, paidAt: now } : {}), ...(s.to === "APPROVED" || s.to === "REJECTED" ? { decidedAt: now } : {}),
          history: [...(w.history as Prisma.JsonArray), step(s.to, admin.name, [s.remarks, reference && `Reference ${reference}`, tds && `Tax ${rupees(tds)}`].filter(Boolean).join(" · "))],
        },
      });
      if (!done.count) throw new HttpError(409, "This withdrawal was already changed. Reload the page.");
      if (s.to === "PAID") await tx.commission.updateMany({ where: { withdrawalId: w.id, status: "APPROVED" }, data: { status: "PAID" } });
      if (s.to === "REJECTED") await tx.commission.updateMany({ where: { withdrawalId: w.id }, data: { withdrawalId: null } });
      await audit(tx, `admin.withdrawal.${s.to.toLowerCase()}`, w.id, { amountPaise: w.amountPaise, tdsPaise: tds, reference, remarks: s.remarks, partner: w.profileId }, admin.id, "withdrawal");
      return { ...w, tds };
    });
    const amount = rupees(w.amountPaise), program = w.profile.program as PartnerProgram, note = s.remarks ? [`Note from our team: ${s.remarks}`] : [];
    const texts: Record<string, [string, string[]]> = {
      UNDER_REVIEW: ["Your withdrawal is being checked", [`We are checking your withdrawal of ${amount}.`, ...note]],
      APPROVED: ["Your withdrawal is approved", [`Your withdrawal of ${amount} is approved. We send the money next.`, ...note]],
      REJECTED: ["Your withdrawal was not approved", [`Your withdrawal of ${amount} was not approved. The amount is back in your balance.`, ...note]],
      PAID: [`We paid you ${rupees(w.amountPaise - w.tds)}`, [`Your withdrawal of ${amount} is paid to ${w.payoutHint}.`, ...(w.tds ? [`Tax held back (TDS): ${rupees(w.tds)}.`] : []), `Reference: ${reference}`, ...note]],
    };
    mailUser(w.profile.userId, ...texts[s.to], program);
    return { ok: true };
  } catch (e) {
    if (clash(e)) throw new HttpError(409, "This reference number is already used for another withdrawal.");
    throw e;
  }
}

/* ---------- admin: partners ---------- */

export type PartnerPatch = { id: string; status?: "APPROVED" | "REJECTED" | "SUSPENDED"; note: string; customRateBps?: number | null; state?: string | null; district?: string | null };

export async function changePartner(admin: { id: string }, x: PartnerPatch): Promise<PartnerProfile> {
  const before = await prisma.partnerProfile.findUnique({ where: { id: x.id } });
  if (!before) throw new HttpError(404, "Partner not found");
  const program = before.program as PartnerProgram;
  if ((x.status === "REJECTED" || x.status === "SUSPENDED") && x.note.length < 3) throw new HttpError(422, "Write a short reason. The partner sees it.");
  if (x.status === "REJECTED" && before.status !== "PENDING") throw new HttpError(409, "Only a new application can be rejected.");
  if (x.status === "SUSPENDED" && before.status !== "APPROVED") throw new HttpError(409, "Only an active partner can be suspended.");
  if (x.status && before.userId === admin.id) throw new HttpError(403, "You can't decide about your own application.");
  const district = x.district === undefined ? before.district : x.district;
  if (x.status === "APPROVED" && program === "AMBASSADOR" && !district) throw new HttpError(422, "Give the ambassador a district first.");
  if (x.status === "APPROVED") await ensureCode(before.userId, program);
  const after = await prisma.$transaction(async (tx) => {
    const row = await tx.partnerProfile.update({
      where: { id: x.id },
      data: {
        ...(x.status ? { status: x.status, reviewNote: x.note || null, ...(x.status === "APPROVED" && !before.approvedAt ? { approvedAt: new Date() } : {}) } : {}),
        ...(x.customRateBps !== undefined ? { customRateBps: x.customRateBps } : {}), ...(x.state !== undefined ? { state: x.state } : {}), ...(x.district !== undefined ? { district: x.district } : {}),
      },
    });
    if (x.status === "APPROVED" || x.status === "SUSPENDED") await tx.referralCode.updateMany({ where: { userId: before.userId, program }, data: { status: x.status === "APPROVED" ? "ACTIVE" : "SUSPENDED", statusReason: x.status === "SUSPENDED" ? x.note : null } });
    const pick = (p: PartnerProfile) => ({ status: p.status, customRateBps: p.customRateBps, state: p.state, district: p.district });
    await audit(tx, "admin.partner.change", x.id, { program, before: pick(before), after: pick(row), note: x.note }, admin.id, "partner");
    return row;
  });
  if (x.status && x.status !== before.status) {
    const name = PROGRAM_NAME[program], why = x.note ? [`Note from our team: ${x.note}`] : [];
    if (x.status === "APPROVED") mailUser(before.userId, before.status === "SUSPENDED" ? `Your ${name} account is active again` : `Welcome to the ${name} programme`, ["Your own link and dashboard are ready. Add your payout details there, so we can pay you.", ...why], program);
    if (x.status === "REJECTED") mailUser(before.userId, `Your ${name} application`, ["Thank you for applying. We can't accept your application right now.", ...why], program);
    if (x.status === "SUSPENDED") mailUser(before.userId, `Your ${name} account is paused`, ["Your link doesn't work and no money is paid while your account is paused.", ...why], program);
  }
  return after;
}

/** An amount added or taken off by hand, e.g. a correction. Always with a reason. */
export async function manualCommission(admin: { id: string }, x: { profileId: string; amountPaise: number; note: string }) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const p = await tx.partnerProfile.findUnique({ where: { id: x.profileId } });
    if (!p || (p.status !== "APPROVED" && p.status !== "SUSPENDED")) throw new HttpError(404, "Partner not found");
    if (p.userId === admin.id) throw new HttpError(403, "You can't change your own balance.");
    const row = await tx.commission.create({ data: { key: `manual:${randomUUID()}`, profileId: p.id, kind: "ADJUSTMENT", amountPaise: x.amountPaise, status: "APPROVED", approveAt: now, approvedAt: now, note: x.note } });
    await audit(tx, "admin.commission.manual", row.id, { amountPaise: x.amountPaise, note: x.note, partner: p.id }, admin.id);
    return row;
  });
}

export async function approveByHand(admin: { id: string }, ids: string[]) {
  return prisma.$transaction(async (tx) => {
    let approved = 0;
    const skipped: string[] = [];
    for (const id of ids) {
      const c = await tx.commission.findUnique({ where: { id } });
      const why = c ? await approvalBlock(tx, c) : "Not found.";
      if (!c || why) skipped.push(why!);
      else {
        await approve(tx, c);
        await audit(tx, "admin.commission.approve", c.id, { amountPaise: c.amountPaise, early: c.approveAt > new Date() }, admin.id);
        approved++;
      }
    }
    return { approved, skipped: [...new Set(skipped)] };
  });
}

/** Takes one pending or approved amount away by hand. */
export async function cancelByHand(admin: { id: string }, id: string, note: string) {
  return prisma.$transaction(async (tx) => {
    const c = await tx.commission.findUnique({ where: { id } });
    if (!c) throw new HttpError(404, "Not found");
    if (c.withdrawalId || (c.status !== "PENDING" && c.status !== "APPROVED")) throw new HttpError(409, "This amount is in a withdrawal or already closed.");
    const now = new Date();
    const n = await tx.commission.updateMany({ where: { status: { in: ["PENDING", "APPROVED"] }, withdrawalId: null, OR: [{ id }, { parentId: id }] }, data: { status: "REVERSED", reversedAt: now, reverseReason: "ADMIN", note } });
    await audit(tx, "admin.commission.cancel", id, { amountPaise: c.amountPaise, note }, admin.id);
    return n.count;
  });
}

/** Turns a link off or on. Off: no new invites, and open ones don't earn. */
export async function switchCode(admin: { id: string }, id: string, active: boolean, note: string) {
  const c = await prisma.referralCode.findUnique({ where: { id } });
  if (!c) throw new HttpError(404, "Code not found");
  if (active && c.program !== "REFER" && (await partnerOf(c.userId, c.program as PartnerProgram))?.status !== "APPROVED") throw new HttpError(409, "Activate the partner first.");
  await prisma.$transaction(async (tx) => {
    await tx.referralCode.update({ where: { id }, data: { status: active ? "ACTIVE" : "SUSPENDED", statusReason: active ? null : note } });
    await audit(tx, active ? "admin.referral-code.activate" : "admin.referral-code.suspend", id, { code: c.code, note }, admin.id, "referralCode");
  });
  if (active && c.program === "REFER") for (const r of await prisma.referral.findMany({ where: { codeId: id, status: "PENDING", firstPaymentId: { not: null } }, select: { id: true } })) await settle(r.id);
}

/** Money a partner still has here; an account with any can't be deleted. */
export async function openMoney(userId: string) {
  const ids = (await prisma.partnerProfile.findMany({ where: { userId }, select: { id: true } })).map((p) => p.id);
  if (!ids.length) return 0;
  if (await prisma.withdrawal.count({ where: { profileId: { in: ids }, status: { in: OPEN_WITHDRAWAL } } })) return 1;
  return Object.values(await balancesOf(ids)).reduce((n, b) => n + Math.max(0, b.pending + b.approved), 0);
}
