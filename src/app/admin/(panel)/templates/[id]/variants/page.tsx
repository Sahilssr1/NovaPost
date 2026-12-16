import { requireAdmin } from "@/lib/auth";
import { VariantStudio } from "@/components/admin/VariantStudio";

export const metadata = { title: "Make variants" };

export default async function TemplateVariantsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  return <VariantStudio id={id} />;
}
