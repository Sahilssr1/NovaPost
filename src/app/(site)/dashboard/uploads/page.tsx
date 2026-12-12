import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { UploadsManager } from "@/components/dashboard/UploadsManager";

export const metadata: Metadata = { title: "Uploads" };
export const dynamic = "force-dynamic";

export default async function UploadsPage() {
  const user = await requireUser("/dashboard/uploads");
  const [items, ent] = await Promise.all([
    prisma.upload.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 300 }),
    getEntitlements(user.id),
  ]);
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Uploads</h1>
      <p className="mb-6 mt-1 text-muted">Your logos, product photos and images. Use them in any design from the editor&apos;s Uploads tab.</p>
      <UploadsManager
        initial={items.map((u) => ({ id: u.id, name: u.name, url: u.url, size: u.size, width: u.width, height: u.height, createdAt: u.createdAt.toISOString() }))}
        limitMb={ent.limits.uploadsMb}
        planName={ent.planName}
      />
    </>
  );
}
