import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { designDocSchema } from "@/lib/design/types";
import { adminLinks } from "@/lib/admin-host-server";
import { EditorLoader } from "@/components/editor/EditorLoader";

export const metadata = { title: "Edit template", robots: { index: false } };

/** Staff edit a template's layers with the same editor; saves go to the admin API. */
export default async function EditTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const t = await prisma.template.findUnique({ where: { id } });
  if (!t) notFound();
  const { href } = await adminLinks();
  const parsed = designDocSchema.safeParse(t.design);
  if (!parsed.success) throw new Error("Template design JSON is invalid. Fix it via the JSON import tool.");
  return (
    <EditorLoader
      id={t.id}
      mode="template"
      title={t.title}
      format={t.format}
      doc={parsed.data}
      updatedAt={t.updatedAt.getTime()}
      isPremium={t.isPremium}
      plan={{ name: "Staff", maxExportScale: 4, pdfExport: true, videoExport: true, premiumTemplates: true }}
      backHref={href("/admin/templates")}
    />
  );
}
