import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { chargeDownload, downloadCost, getCreditConfig, getWallet } from "@/lib/credits";
import { getEntitlements } from "@/lib/plans";
import { asTier, includedTier } from "@/lib/tiers";
import { recordCreatorEarning } from "@/lib/creators";

export const GET = handler(async () => {
  const user = await apiUser();
  const items = await prisma.download.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100, include: { design: { select: { id: true, title: true, thumbnailUrl: true } } } });
  return ok({ items });
});

/**
 * Authorises an export before the browser renders the file, charges credits and records it.
 * Exports are rendered client-side from the canvas, so this is the gate.
 * `dryRun: true` only returns the price and balance (used by the Download window).
 */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(
    req,
    z.object({
      designId: z.string().max(64),
      format: z.enum(["PNG", "JPG", "PDF", "MP4", "WEBM"]),
      scale: z.number().min(0.25).max(4),
      transparent: z.boolean().optional().default(false),
      dryRun: z.boolean().optional().default(false),
    }),
  );
  const design = await prisma.design.findFirst({ where: { id: body.designId, userId: user.id, deletedAt: null }, include: { template: { select: { isPremium: true, tier: true } } } });
  if (!design) throw new HttpError(404, "Design not found");
  const transparent = body.transparent && body.format === "PNG";
  const scale = body.format === "WEBM" || body.format === "MP4" ? 1 : body.scale;

  const [cfg, ent] = await Promise.all([getCreditConfig(), getEntitlements(user.id)]);
  const included = { tier: includedTier(ent.limits), hdUpTo: Number(ent.limits.maxExportScale) || 1 };
  const tier = design.template ? asTier(design.template.tier, design.template.isPremium) : "ESSENTIALS";
  const price = downloadCost(cfg, { format: body.format, scale, tier, transparent }, included);

  // Same design, format and size again soon after is free (failed or repeated downloads)
  const since = new Date(Date.now() - cfg.freeRedownloadHours * 3600_000);
  const recent = cfg.freeRedownloadHours > 0
    ? await prisma.download.findFirst({ where: { userId: user.id, designId: design.id, format: body.format, scale, transparent, createdAt: { gte: since }, credits: { gt: 0 } }, select: { id: true } })
    : null;
  const cost = recent ? 0 : price.cost;
  const label = recent ? "Free re-download" : price.label;

  if (body.dryRun) {
    const wallet = await getWallet(user.id);
    return ok({ cost, label, free: !!recent, wallet, enough: wallet.total >= cost });
  }

  const r = await chargeDownload(user.id, cost, `${label} · ${design.title}`.slice(0, 120), (tx) =>
    tx.download.create({ data: { userId: user.id, designId: design.id, templateId: design.templateId, format: body.format, scale, transparent, credits: cost } }),
  );
  // the template's creator earns from paid downloads (src/lib/creators.ts has the rules)
  if (cost > 0 && design.templateId) await recordCreatorEarning(r.downloadId);
  return ok({ allowed: true, downloadId: r.downloadId, charged: cost, balance: r.balance });
});
