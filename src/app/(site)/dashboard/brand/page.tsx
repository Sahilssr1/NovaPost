import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/plans";
import { BrandKitEditor, type Kit } from "@/components/dashboard/BrandKitEditor";

export const metadata: Metadata = { title: "Brand kit" };
export const dynamic = "force-dynamic";

export default async function BrandPage() {
  const user = await requireUser("/dashboard/brand");
  const [kits, ent] = await Promise.all([
    prisma.brandKit.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    getEntitlements(user.id),
  ]);
  const data: Kit[] = kits.map((k) => ({
    id: k.id, name: k.name, businessName: k.businessName ?? "", tagline: k.tagline ?? "", logoUrl: k.logoUrl ?? "", phone: k.phone ?? "", whatsapp: k.whatsapp ?? "",
    website: k.website ?? "", email: k.email ?? "", address: k.address ?? "", colors: (k.colors as string[]) ?? [], fonts: (k.fonts as Kit["fonts"]) ?? {},
    socials: (k.socials as Kit["socials"]) ?? {}, isDefault: k.isDefault,
  }));
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Brand kit</h1>
      <p className="mb-6 mt-1 text-muted">Save your logo, colours and contact details once. In the editor, one tap puts them on any design.</p>
      <BrandKitEditor initial={data} maxKits={ent.limits.maxBrandKits} planName={ent.planName} defaultName={user.name} />
    </>
  );
}
