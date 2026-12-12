import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { FORMATS } from "@/lib/design/formats";
import { LAYOUTS, PALETTES } from "@/lib/design/generator";
import { PageHead } from "@/components/admin/ui";
import { TemplatesManager, type TemplateOptions } from "@/components/admin/TemplatesManager";

export const metadata = { title: "Templates" };

export default async function AdminTemplatesPage() {
  const user = await requireAdmin();
  const [categories, festivals, industries, languages, licenses] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.festival.findMany({ where: { active: true }, orderBy: { date: "asc" }, select: { id: true, name: true, date: true } }),
    prisma.industry.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.language.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { code: true, name: true } }),
    prisma.license.findMany({ orderBy: { code: "asc" }, select: { id: true, name: true, code: true } }),
  ]);
  const options: TemplateOptions = {
    categories,
    festivals: festivals.map((f) => ({ id: f.id, name: `${f.name} (${f.date.getFullYear()})` })),
    industries,
    languages,
    licenses: licenses.map((l) => ({ id: l.id, name: l.name })),
    formats: FORMATS.map((f) => ({ key: f.key, name: f.name, video: !!f.video, width: f.width, height: f.height })),
    layouts: LAYOUTS,
    palettes: Object.entries(PALETTES).map(([key, p]) => ({ key, name: p.name, colors: [p.bg, p.accent, p.ink] })),
  };
  return (
    <>
      <PageHead title="Templates" sub="Everything users can start from. Drafts are only visible to staff." />
      <Suspense>
        <TemplatesManager options={options} canDelete={user.role === "ADMIN"} />
      </Suspense>
    </>
  );
}
