import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { maskPan } from "@/lib/creator-rules";
import { creatorBalances, getCreatorConfig } from "@/lib/creators";
import { CreatorApply } from "@/components/creator/CreatorApply";
import { CreatorStudio } from "@/components/creator/CreatorStudio";

export const metadata: Metadata = { title: "Creator" };
export const dynamic = "force-dynamic";

export default async function CreatorPage() {
  const user = await requireUser("/dashboard/creator");
  const [profile, config] = await Promise.all([prisma.creatorProfile.findUnique({ where: { userId: user.id } }), getCreatorConfig()]);

  if (!profile || profile.status !== "APPROVED") {
    return (
      <CreatorApply
        config={config}
        state={profile ? { status: profile.status as "PENDING" | "REJECTED" | "SUSPENDED", note: profile.reviewNote, displayName: profile.displayName, upiId: profile.upiId, portfolioUrl: profile.portfolioUrl ?? "", bio: profile.bio ?? "" } : null}
        defaultName={user.name}
      />
    );
  }

  const [balance, templates, designs, payouts, categories, festivals, industries, languages, sums] = await Promise.all([
    creatorBalances([profile.id]).then((b) => b[profile.id]),
    prisma.template.findMany({
      where: { createdById: user.id, status: { in: ["PENDING_REVIEW", "REJECTED", "PUBLISHED", "ARCHIVED"] } },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, status: true, tier: true, width: true, height: true, reviewNote: true, submittedAt: true, useCount: true, updatedAt: true, thumbnailUrl: true },
    }),
    prisma.design.findMany({ where: { userId: user.id, deletedAt: null, OR: [{ templateId: null }, { template: { createdById: user.id } }] }, orderBy: { updatedAt: "desc" }, take: 60, select: { id: true, title: true, width: true, height: true, thumbnailUrl: true, updatedAt: true } }),
    prisma.creatorPayout.findMany({ where: { creatorId: profile.id }, orderBy: { createdAt: "desc" }, take: 24, select: { id: true, amountPaise: true, upiId: true, reference: true, createdAt: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.festival.findMany({ where: { active: true }, orderBy: { date: "asc" }, select: { id: true, name: true } }),
    prisma.industry.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.language.findMany({ select: { code: true, name: true } }),
    prisma.creatorEarning.groupBy({ by: ["templateId"], where: { creatorId: profile.id, status: { not: "VOID" } }, _sum: { amountPaise: true }, _count: true }),
  ]);
  const by = new Map(sums.map((s) => [s.templateId, s]));

  return (
    <CreatorStudio
      profile={{ displayName: profile.displayName, bio: profile.bio ?? "", portfolioUrl: profile.portfolioUrl ?? "", upiId: profile.upiId, pan: maskPan(profile.pan) }}
      config={config}
      balance={balance}
      templates={templates.map((t) => ({ ...t, submittedAt: t.submittedAt?.toISOString() ?? null, updatedAt: t.updatedAt.toISOString(), paidDownloads: by.get(t.id)?._count ?? 0, earnedPaise: by.get(t.id)?._sum.amountPaise ?? 0 }))}
      designs={designs.map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() }))}
      payouts={payouts.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))}
      options={{ categories, festivals, industries, languages }}
    />
  );
}
