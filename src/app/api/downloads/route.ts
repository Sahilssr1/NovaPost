import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { getEntitlements } from "@/lib/plans";

export const GET = handler(async () => {
  const user = await apiUser();
  const items = await prisma.download.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100, include: { design: { select: { id: true, title: true, thumbnailUrl: true } } } });
  return ok({ items });
});

/**
 * Authorises an export before the browser renders the file, then records it.
 * Exports are rendered client-side from the canvas, so this is the plan gate.
 */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ designId: z.string().max(64), format: z.enum(["PNG", "JPG", "PDF", "WEBM"]), scale: z.number().min(0.25).max(4) }));
  const design = await prisma.design.findFirst({ where: { id: body.designId, userId: user.id }, include: { template: { select: { isPremium: true } } } });
  if (!design) throw new HttpError(404, "Design not found");
  const ent = await getEntitlements(user.id);
  const L = ent.limits;
  if (design.template?.isPremium && !L.premiumTemplates) throw new HttpError(402, "This design uses a Premium template. Upgrade to Professional to download it.", "PREMIUM_TEMPLATE");
  if (body.scale > L.maxExportScale) throw new HttpError(402, `${body.scale}× exports need a higher plan (your limit is ${L.maxExportScale}×).`, "EXPORT_SCALE");
  if (body.format === "PDF" && !L.pdfExport) throw new HttpError(402, "PDF downloads are available from the Starter plan.", "PDF_EXPORT");
  if (body.format === "WEBM" && !L.videoExport) throw new HttpError(402, "Video downloads are available from the Starter plan.", "VIDEO_EXPORT");
  const d = await prisma.download.create({ data: { userId: user.id, designId: design.id, templateId: design.templateId, format: body.format, scale: body.scale } });
  return ok({ allowed: true, downloadId: d.id });
});
