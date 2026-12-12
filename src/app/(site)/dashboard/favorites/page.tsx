import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/locale";
import { templateCardSelect } from "@/lib/templates";
import { TemplateCard } from "@/components/templates/TemplateCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Favourites" };
export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const user = await requireUser("/dashboard/favorites");
  const { t } = await getT();
  const favs = await prisma.favorite.findMany({
    where: { userId: user.id, template: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: { template: { select: templateCardSelect } },
  });
  const labels = { use: t("common.useTemplate"), free: t("common.free"), premium: t("common.premium") };
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Favourites</h1>
      <p className="mb-6 mt-1 text-muted">Templates you&apos;ve saved with the ♥ button.</p>
      {favs.length === 0 ? (
        <EmptyState icon={<Heart />} title="No favourites yet" body="Tap the heart on any template to keep it here for later.">
          <ButtonLink href="/templates">Browse templates</ButtonLink>
        </EmptyState>
      ) : (
        <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 xl:columns-5">
          {favs.map((f) => (
            <div key={f.templateId} className="mb-4 break-inside-avoid">
              <TemplateCard t={{ ...f.template, favorite: true }} labels={labels} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
