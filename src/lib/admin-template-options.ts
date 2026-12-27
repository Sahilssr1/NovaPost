import "server-only";
import { prisma } from "@/lib/db";
import { formatIndia } from "@/lib/india-time";
import { FORMATS } from "@/lib/design/formats";
import { LAYOUTS, PALETTES } from "@/lib/design/generator";
import type { TemplateOptions } from "@/components/admin/TemplatesManager";

/** Lists for the admin template forms (categories, festivals, sizes…). */
export async function loadTemplateOptions(): Promise<TemplateOptions> {
  const [categories, festivals, industries, languages, licenses] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.festival.findMany({ where: { active: true }, orderBy: { date: "asc" }, select: { id: true, name: true, date: true } }),
    prisma.industry.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.language.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { code: true, name: true } }),
    prisma.license.findMany({ orderBy: { code: "asc" }, select: { id: true, name: true, code: true } }),
  ]);
  return {
    categories,
    festivals: festivals.map((f) => ({ id: f.id, name: `${f.name} (${formatIndia(f.date, { year: "numeric" })})` })),
    industries,
    languages,
    licenses: licenses.map((l) => ({ id: l.id, name: l.name })),
    formats: FORMATS.map((f) => ({ key: f.key, name: f.name, video: !!f.video, width: f.width, height: f.height })),
    layouts: LAYOUTS,
    palettes: Object.entries(PALETTES).map(([key, p]) => ({ key, name: p.name, colors: [p.bg, p.accent, p.ink] })),
  };
}
