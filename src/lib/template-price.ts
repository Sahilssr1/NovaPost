import "server-only";
import { prisma } from "./db";
import { asTier, tierRank, type Tier } from "./tiers";
import { paidTemplateInside } from "./template-match";

/** Every template in a design: the one it was started (or copied) from, and those added to its pages in the editor. */
export function templatesUsed(design: { templateId: string | null; data: unknown }): string[] {
  const pages = (design.data as { pages?: { templateId?: unknown }[] } | null)?.pages ?? [];
  const ids = [design.templateId, ...(Array.isArray(pages) ? pages.map((p) => p?.templateId) : [])];
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id !== ""))];
}

/** The template that decides what a download costs: the highest tier used in the design (its creator earns from it). */
export async function pricedTemplate(design: { templateId: string | null; data: unknown }, userId: string): Promise<{ templateId: string | null; tier: Tier }> {
  const noted = await notedTemplate(design);
  // a paid template that was copied in without its mark (never stops a download when this check fails)
  const copied = await paidTemplateInside(design, userId).catch((e) => {
    console.error("[price] template check failed:", (e as Error).message);
    return null;
  });
  return copied && tierRank(copied.tier) > tierRank(noted.tier) ? copied : noted;
}

/** The highest tier among the templates written down in the design. */
async function notedTemplate(design: { templateId: string | null; data: unknown }): Promise<{ templateId: string | null; tier: Tier }> {
  const ids = templatesUsed(design);
  if (!ids.length) return { templateId: null, tier: "ESSENTIALS" };
  const found = await prisma.template.findMany({ where: { id: { in: ids } }, select: { id: true, tier: true, isPremium: true } });
  // keep the order of `ids`: with equal tiers the design's own template wins
  const used = ids.flatMap((id) => found.filter((t) => t.id === id)).map((t) => ({ templateId: t.id, tier: asTier(t.tier, t.isPremium) }));
  return used.reduce<{ templateId: string | null; tier: Tier }>((best, t) => (!best.templateId || tierRank(t.tier) > tierRank(best.tier) ? t : best), { templateId: null, tier: "ESSENTIALS" });
}
