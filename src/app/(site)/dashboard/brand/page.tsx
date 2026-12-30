import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { toKit } from "@/lib/brand";
import { BrandStudio } from "@/components/brand/BrandStudio";

export const metadata: Metadata = { title: "Brand kit" };
export const dynamic = "force-dynamic";

export default async function BrandPage() {
  const user = await requireUser("/dashboard/brand");
  const mine = { userId: user.id, deletedAt: null };
  const pick = { id: true, title: true, format: true, thumbnailUrl: true, updatedAt: true, brandTemplate: true } as const;
  const [kits, templates, recent, ent] = await Promise.all([
    prisma.brandKit.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    prisma.design.findMany({ where: { ...mine, brandTemplate: true }, orderBy: { updatedAt: "desc" }, take: 100, select: pick }),
    prisma.design.findMany({ where: { ...mine, brandTemplate: false }, orderBy: { updatedAt: "desc" }, take: 24, select: pick }),
    getEntitlements(user.id),
  ]);
  return (
    <BrandStudio
      initial={kits.map(toKit)}
      designs={[...templates, ...recent].map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() }))}
      maxKits={ent.limits.maxBrandKits}
      planName={ent.planName}
      defaultName={user.name}
    />
  );
}
