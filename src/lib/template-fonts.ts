import { prisma } from "./db";
import { designToSvg } from "./design/svg";
import { embedFonts } from "./design/svg-fonts";
import type { DesignDoc } from "./design/types";

/**
 * Fetches the fonts of all published template pictures once, slowly in the background, so the first visitor
 * doesn't wait for them. What is on disk already is only read, so later starts finish quickly.
 */
export async function prepareTemplateFonts(): Promise<number> {
  const ids = await prisma.template.findMany({ where: { status: "PUBLISHED", thumbnailUrl: null }, orderBy: [{ isTrending: "desc" }, { popularity: "desc" }], select: { id: true } });
  let done = 0;
  let failed = 0;
  for (const { id } of ids) {
    const t = await prisma.template.findUnique({ where: { id }, select: { design: true } });
    if (!t) continue;
    const { complete } = await embedFonts(designToSvg(t.design as unknown as DesignDoc), "used");
    if (complete) done++;
    // Google can't be reached: the pictures fetch their fonts when somebody opens them
    else if (++failed >= 5) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  return done;
}
