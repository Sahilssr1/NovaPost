import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { chargeDownload, downloadCost, getCreditConfig, getWallet } from "@/lib/credits";
import { getEntitlements } from "@/lib/plans";
import { includedTier } from "@/lib/tiers";
import { pricedTemplate } from "@/lib/template-price";
import { designHash } from "@/lib/design/hash";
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
  const design = await prisma.design.findFirst({ where: { id: body.designId, userId: user.id, deletedAt: null }, select: { id: true, title: true, templateId: true, data: true } });
  if (!design) throw new HttpError(404, "Design not found");
  const transparent = body.transparent && body.format === "PNG";
  const scale = body.format === "WEBM" || body.format === "MP4" ? 1 : body.scale;

  const [cfg, ent] = await Promise.all([getCreditConfig(), getEntitlements(user.id)]);
  const included = { tier: includedTier(ent.limits), hdUpTo: Number(ent.limits.maxExportScale) || 1 };
  const { templateId, tier } = await pricedTemplate(design, user.id);
  const price = downloadCost(cfg, { format: body.format, scale, tier, transparent }, included);

  // Same design, format and size again soon after is free (failed or repeated downloads), as long as nothing in it was
  // changed: otherwise one design could be turned into poster after poster for a single credit
  const contentHash = designHash(design.data);
  const since = new Date(Date.now() - cfg.freeRedownloadHours * 3600_000);
  const recent = cfg.freeRedownloadHours > 0
    ? await prisma.download.findFirst({ where: { userId: user.id, designId: design.id, format: body.format, scale, transparent, createdAt: { gte: since }, credits: { gte: Math.max(1, price.cost) }, OR: [{ contentHash }, { contentHash: null }] }, select: { id: true } })
    : null;
  const cost = recent ? 0 : price.cost;
  const label = recent ? "Free re-download" : price.label;

  if (body.dryRun) {
    const wallet = await getWallet(user.id);
    // tells the Download window why a design that was downloaded a moment ago costs credits again
    const changed = !recent && cfg.freeRedownloadHours > 0 && !!(await prisma.download.count({ where: { userId: user.id, designId: design.id, format: body.format, scale, transparent, createdAt: { gte: since }, credits: { gte: 1 }, NOT: { contentHash } } }));
    return ok({ cost, label, free: !!recent, changed, wallet, enough: wallet.total >= cost });
  }

  const r = await chargeDownload(user.id, cost, `${label} · ${design.title}`.slice(0, 120), (tx) =>
    tx.download.create({ data: { userId: user.id, designId: design.id, templateId, format: body.format, scale, transparent, credits: cost, contentHash } }),
  );
  // the template's creator earns from paid downloads (src/lib/creators.ts has the rules)
  if (cost > 0 && templateId) await recordCreatorEarning(r.downloadId, r);
  return ok({ allowed: true, downloadId: r.downloadId, charged: cost, balance: r.balance });
});
