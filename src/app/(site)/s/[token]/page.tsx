import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/site-url";
import { getCurrentUser } from "@/lib/auth";
import { CopySharedButton } from "./CopySharedButton";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

const findShared = cache(async (token: string) =>
  token.length > 40
    ? null
    : prisma.design.findFirst({
        where: { shareToken: token, shared: true, deletedAt: null },
        select: { title: true, width: true, height: true, thumbnailUrl: true, updatedAt: true, user: { select: { name: true } } },
      }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await findShared((await params).token);
  if (!d) return { title: "Design not found", robots: { index: false } };
  const image = d.thumbnailUrl ? (/^https?:/.test(d.thumbnailUrl) ? d.thumbnailUrl : `${appUrl()}${d.thumbnailUrl}`) : undefined;
  // the preview WhatsApp / Facebook show for the link; kept out of search engines
  return {
    title: d.title,
    description: "Made with Kalavix: festival wishes, shop offers and business posts in minutes.",
    robots: { index: false, follow: false },
    openGraph: { title: d.title, description: "Made with Kalavix", images: image ? [{ url: image }] : undefined, type: "website" },
    twitter: { card: "summary_large_image", title: d.title, images: image ? [image] : undefined },
  };
}

export default async function SharedDesignPage({ params }: Props) {
  const { token } = await params;
  const d = await findShared(token);
  if (!d) notFound();
  const user = await getCurrentUser();
  const by = d.user.name.trim().split(/\s+/)[0];

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:py-14">
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid place-items-center rounded-3xl border border-line bg-paper p-4 sm:p-8">
          {d.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.thumbnailUrl} alt={d.title} width={d.width} height={d.height} className="h-auto max-h-[55vh] w-auto md:max-h-[70vh] max-w-full rounded-xl shadow-[0_20px_60px_-20px_rgba(20,16,60,0.35)]" />
          ) : (
            <p className="py-24 text-sm text-muted">Preview is being prepared. Open the link again in a minute.</p>
          )}
        </div>
        <aside className="space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted">Shared design</p>
            <h1 className="mt-1 font-display text-2xl font-bold leading-tight">{d.title}</h1>
            <p className="mt-1 text-sm text-muted">
              {by ? `by ${by} · ` : ""}
              {d.width} × {d.height} px
            </p>
          </div>
          <CopySharedButton token={token} signedIn={!!user} />
          <div className="rounded-2xl bg-brand-soft p-4 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-brand"><Sparkles className="size-4" /> Make your own</p>
            <p className="mt-1 text-ink/70">Festival wishes, shop offers, invites and WhatsApp status in Hindi & English. Free to start.</p>
            <Link href="/templates" className="mt-3 inline-flex font-semibold text-brand hover:underline">Browse templates →</Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
