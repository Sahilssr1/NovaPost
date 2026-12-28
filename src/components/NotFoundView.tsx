import Link from "next/link";
import { Home, LayoutTemplate, Search } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";

/** Friendly "page not found" with a template search and ways back. */
export function NotFoundView({ standalone = false }: { standalone?: boolean }) {
  return (
    <div className={standalone ? "grid min-h-dvh place-items-center bg-paper px-4 py-12" : "px-4 py-16 sm:py-24"}>
      <div className="mx-auto max-w-lg text-center">
        {standalone && (
          <Link href="/" aria-label="Kalavix home" className="mb-8 inline-block"><LogoMark className="h-10 w-auto" /></Link>
        )}
        <p className="font-display text-7xl font-extrabold tracking-tight text-brand sm:text-8xl">404</p>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-muted">The link may be old or typed wrong. Try searching templates, or head back home.</p>
        <form action="/templates" className="mx-auto mt-6 flex max-w-md items-center gap-2 rounded-2xl border border-line bg-white p-1.5 shadow-sm">
          <Search className="ml-2 size-4 shrink-0 text-muted" />
          <input name="q" aria-label="Search templates" placeholder="Festival wishes, birthday, shop sale…" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" />
          <button type="submit" className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:brightness-110">Search</button>
        </form>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink/30"><Home className="size-4" /> Home</Link>
          <Link href="/templates" className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink/30"><LayoutTemplate className="size-4" /> All templates</Link>
        </div>
      </div>
    </div>
  );
}
