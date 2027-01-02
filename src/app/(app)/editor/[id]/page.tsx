import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { designDocSchema } from "@/lib/design/types";
import { isOldThumb } from "@/lib/thumbs";
import { EditorLoader } from "@/components/editor/EditorLoader";

export const metadata = { title: "Editor", robots: { index: false } };

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/editor/${id}`);
  const design = await prisma.design.findFirst({ where: { id, userId: user.id, deletedAt: null }, include: { template: { select: { isPremium: true } } } });
  if (!design) notFound();
  const parsed = designDocSchema.safeParse(design.data);
  if (!parsed.success) throw new Error("This design's data is damaged and can't be opened.");
  const ent = await getEntitlements(user.id);
  const L = ent.limits;
  return (
    <EditorLoader
      id={design.id}
      mode="design"
      title={design.title}
      format={design.format}
      doc={parsed.data}
      updatedAt={design.updatedAt.getTime()}
      oldThumb={isOldThumb(design.thumbnailUrl)}
      isPremium={!!design.template?.isPremium}
      plan={{ name: ent.planName, maxExportScale: L.maxExportScale, pdfExport: !!L.pdfExport, videoExport: !!L.videoExport, premiumTemplates: !!L.premiumTemplates }}
      backHref="/dashboard"
    />
  );
}
