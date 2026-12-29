import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity";
import { applySchema, displayNameSchema, maskPan, UPI_RE } from "@/lib/creator-rules";
import { creatorBalances, getCreatorConfig, mailTeam } from "@/lib/creators";

/** The signed-in user's creator profile (PAN masked) and balances. */
export const GET = handler(async () => {
  const user = await apiUser();
  const p = await prisma.creatorProfile.findUnique({ where: { userId: user.id } });
  if (!p) return ok({ profile: null });
  const bal = (await creatorBalances([p.id]))[p.id];
  return ok({ profile: { ...p, pan: maskPan(p.pan) }, balance: bal });
});

/** Apply (or re-apply after a rejection). */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`creator-apply:${user.id}`, 5, 3600_000).ok) throw new HttpError(429, "Too many attempts. Please try again in an hour.");
  const cfg = await getCreatorConfig();
  if (!cfg.enabled) throw new HttpError(403, "Creator applications are closed right now.");
  const body = await parseBody(req, applySchema);
  const existing = await prisma.creatorProfile.findUnique({ where: { userId: user.id } });
  if (existing && existing.status !== "REJECTED") throw new HttpError(409, existing.status === "PENDING" ? "Your application is already being reviewed." : "You already have a creator account.");
  const data = { displayName: body.displayName, bio: body.bio || null, portfolioUrl: body.portfolioUrl || null, upiId: body.upiId, pan: body.pan, status: "PENDING", reviewNote: null };
  const p = existing
    ? await prisma.creatorProfile.update({ where: { id: existing.id }, data })
    : await prisma.creatorProfile.create({ data: { ...data, userId: user.id } });
  await logActivity(user.id, "creator.apply", "creator", p.id);
  await mailTeam("New creator application", "Someone applied to become a creator", [`Creator name: ${p.displayName}`], "Admin → Creators");
  return ok({ profile: { ...p, pan: maskPan(p.pan) } });
});

/** Approved creators can change their public name, bio, link and payout UPI ID. */
export const PATCH = handler(async (req: Request) => {
  const user = await apiUser();
  const p = await prisma.creatorProfile.findUnique({ where: { userId: user.id } });
  if (!p || p.status !== "APPROVED") throw new HttpError(403, "Only approved creators can change these details.");
  const body = await parseBody(
    req,
    z.object({
      displayName: displayNameSchema.optional(),
      bio: z.string().trim().max(300).optional(),
      portfolioUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Enter a full link starting with https://").optional(),
      upiId: z.string().trim().max(120).refine((v) => UPI_RE.test(v), "Enter a UPI ID like yourname@okaxis").optional(),
    }),
  );
  const next = await prisma.creatorProfile.update({
    where: { id: p.id },
    data: { ...body, ...(body.bio !== undefined ? { bio: body.bio || null } : {}), ...(body.portfolioUrl !== undefined ? { portfolioUrl: body.portfolioUrl || null } : {}) },
  });
  if (body.upiId && body.upiId !== p.upiId) await logActivity(user.id, "creator.upi.change", "creator", p.id);
  return ok({ profile: { ...next, pan: maskPan(next.pan) } });
});
