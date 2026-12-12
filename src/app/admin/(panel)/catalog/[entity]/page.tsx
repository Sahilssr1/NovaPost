import { notFound } from "next/navigation";
import { requireFullAdmin } from "@/lib/auth";
import { ENTITY_UI } from "@/lib/admin-fields";
import { PageHead } from "@/components/admin/ui";
import { EntityManager } from "@/components/admin/EntityManager";

export async function generateMetadata({ params }: { params: Promise<{ entity: string }> }) {
  return { title: ENTITY_UI[(await params).entity]?.title ?? "Catalogue" };
}

export default async function CatalogPage({ params }: { params: Promise<{ entity: string }> }) {
  await requireFullAdmin();
  const { entity } = await params;
  const ui = ENTITY_UI[entity];
  if (!ui) notFound();
  return (
    <>
      <PageHead title={ui.title} sub={ui.sub} />
      <EntityManager key={entity} entity={entity} />
    </>
  );
}
