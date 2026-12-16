import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { CreatorReview } from "@/components/admin/CreatorReview";

export const metadata = { title: "Creator review" };

export default async function CreatorReviewPage() {
  await requireAdmin();
  const [categories, festivals, industries] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.festival.findMany({ orderBy: { date: "asc" }, select: { id: true, name: true } }),
    prisma.industry.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHead title="Creator review" sub="Templates sent by creators. Publish with a tier, or send back with a reason." />
      <CreatorReview options={{ categories, festivals, industries }} />
    </>
  );
}
