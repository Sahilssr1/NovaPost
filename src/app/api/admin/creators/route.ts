import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { CREATOR_STATUSES, creatorConfigSchema } from "@/lib/creator-rules";
import { creatorBalances, getCreatorConfig, mailCreator, setCreatorConfig } from "@/lib/creators";

/** Applications and creators, newest first, with balances. Full PAN is shown to admins only. */
export const GET = handler(async (req: Request) => {
  await apiAdmin();
  const status = new URL(req.url).searchParams.get("status") || undefined;
  const items = await prisma.creatorProfile.findMany({
    where: status ? { status } : {},
    orderBy: [{ updatedAt: "desc" }],
    take: 200,
    include: { user: { select: { email: true, name: true, createdAt: true } } },
  });
  const ids = items.map((c) => c.id);
  const [bal, live] = await Promise.all([
    creatorBalances(ids),
    prisma.template.groupBy({ by: ["createdById"], where: { createdById: { in: items.map((c) => c.userId) }, status: "PUBLISHED" }, _count: true }),
  ]);
  // the same PAN or UPI ID on two accounts can mean one person with several accounts
  const same = await prisma.creatorProfile.findMany({ where: { OR: [{ pan: { in: items.map((c) => c.pan) } }, { upiId: { in: items.map((c) => c.upiId) } }] }, select: { id: true, displayName: true, pan: true, upiId: true } });
  const lower = (s: string) => s.toLowerCase();
  const sameAs = (c: (typeof items)[number]) =>
    same.filter((o) => o.id !== c.id && (o.pan === c.pan || lower(o.upiId) === lower(c.upiId)))
      .map((o) => ({ name: o.displayName, what: [o.pan === c.pan && "PAN", lower(o.upiId) === lower(c.upiId) && "UPI ID"].filter(Boolean).join(" and ") }));
  const liveBy = new Map(live.map((l) => [l.createdById, l._count]));
  return ok({ items: items.map((c) => ({ ...c, balance: bal[c.id], liveTemplates: liveBy.get(c.userId) ?? 0, sameAs: sameAs(c) })), config: await getCreatorConfig() });
});

/** Approve, reject or suspend a creator. */
export const PATCH = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const body = await parseBody(req, z.object({ id: z.string().max(64), status: z.enum(CREATOR_STATUSES), reviewNote: z.string().trim().max(500).optional() }));
  const c = await prisma.creatorProfile.findUnique({ where: { id: body.id }, include: { user: { select: { email: true } } } });
  if (!c) throw new HttpError(404, "Creator not found");
  if (body.status === "REJECTED" && !body.reviewNote) throw new HttpError(400, "Say why, so the applicant knows what to fix.");
  const next = await prisma.creatorProfile.update({
    where: { id: c.id },
    data: { status: body.status, reviewNote: body.reviewNote || null, ...(body.status === "APPROVED" && !c.approvedAt ? { approvedAt: new Date() } : {}) },
  });
  await logActivity(admin.id, "admin.creator.status", "creator", c.id, { status: body.status });
  if (body.status !== c.status) {
    if (body.status === "APPROVED" && c.approvedAt)
      await mailCreator(c.user.email, "Your Kalavix creator account is active again", "Your creator account is active again", [`Hi ${c.displayName}, you can submit designs and earn from downloads again.`]);
    else if (body.status === "APPROVED")
      await mailCreator(c.user.email, "You're a Kalavix creator", "Your creator account is approved", [
        `Hi ${c.displayName}, you can now submit your designs as templates.`,
        "Open the creator dashboard, choose one of your designs and send it for review. Once a template is live, you earn every time a paying customer downloads it.",
      ]);
    if (body.status === "REJECTED")
      await mailCreator(c.user.email, "About your Kalavix creator application", "Your application wasn't approved this time", [`Reason: ${body.reviewNote}`, "You can fix this and apply again from the creator dashboard."]);
    if (body.status === "SUSPENDED")
      await mailCreator(c.user.email, "Your Kalavix creator account is paused", "Your creator account is paused", [body.reviewNote ? `Reason: ${body.reviewNote}` : "Please contact support for details.", "Your templates won't earn while the account is paused."]);
  }
  return ok({ creator: next });
});

/** Earnings per tier, hold period, minimum payout, open/closed. */
export const PUT = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const body = await parseBody(req, creatorConfigSchema);
  const config = await setCreatorConfig(body);
  await logActivity(admin.id, "admin.creator.config", "setting", "creators", body as unknown as Record<string, unknown>);
  return ok({ config });
});
