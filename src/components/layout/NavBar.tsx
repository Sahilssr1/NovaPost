"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Search, X, LayoutDashboard, Shield, LogOut } from "lucide-react";
import { Logo } from "./Logo";
import { ButtonLink } from "@/components/ui/Button";
import { LangToggle } from "./LangToggle";
import { FEATURES } from "@/lib/features";

type Labels = Record<"templates" | "festivals" | "business" | "video" | "ai" | "pricing" | "login" | "signup" | "start" | "dashboard" | "admin" | "search", string>;

export function NavBar({ user, locale, labels, heroDark: heroDarkInitial = false }: { user: { name: string; staff: boolean } | null; locale: "en" | "hi"; labels: Labels; heroDark?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [q, setQ] = useState("");
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  // read ?kind= after load (reading it while rendering would differ between server and browser)
  const [kind, setKind] = useState<string | null>(null);
  useEffect(() => setKind(new URLSearchParams(window.location.search).get("kind")), [pathname]);
  // light-on-dark only over a hero that asks for it (the classic violet landing hero has data-hero-dark)
  const [heroDark, setHeroDark] = useState(heroDarkInitial);
  useEffect(() => setHeroDark(!!document.querySelector("[data-hero-dark]")), [pathname]);

  const links = [
    { href: "/templates", label: labels.templates },
    { href: "/festivals", label: labels.festivals },
    { href: "/business", label: labels.business },
    { href: "/templates?kind=VIDEO", label: labels.video },
    ...(FEATURES.aiDesign ? [{ href: "/ai", label: labels.ai }] : []),
    { href: "/pricing", label: labels.pricing },
  ];
  // Over the classic signed-out home hero (deep violet) the bar starts light-on-dark.
  const onDark = heroDark && pathname === "/" && !user && !scrolled && !open;
  const linkTone = onDark ? "text-white/90 hover:bg-white/10 hover:text-white" : "text-ink hover:bg-ink/[0.06]";
  // crisp, slightly tight bold text in a soft rounded hover pill
  const linkBase = "kx-navlink inline-flex h-10 items-center whitespace-nowrap rounded-xl px-3.5 text-[15px] font-bold tracking-[-0.015em] transition-colors duration-150";
  const isActive = (href: string) => {
    const [path, query] = href.split("?");
    if (pathname !== path) return false;
    // "Templates" and "Video" share /templates: only one of them is the current page
    return query ? kind === "VIDEO" : kind !== "VIDEO";
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/templates${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
  };
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <header className={`kx-nav sticky top-0 z-50 border-b transition-[background-color,border-color] duration-200 ${scrolled ? "border-line/70 bg-paper/95" : "border-transparent bg-transparent"}`}>
      <div className="mx-auto flex h-[72px] max-w-[1320px] items-center gap-4 px-4 sm:px-6">
        <Logo dark={onDark} />
        <nav className="ml-3 hidden items-center gap-0.5 xl:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className={`${linkBase} ${!onDark && isActive(l.href) ? "bg-brand/10 text-brand hover:bg-brand/15" : linkTone}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <form onSubmit={submit} className="ml-auto hidden max-w-xs flex-1 lg:block xl:hidden 2xl:block" role="search">
          <label className="relative block">
            <span className="sr-only">Search templates</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} className="h-10 w-full rounded-full border border-line bg-white/80 pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10" />
          </label>
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 lg:ml-0 xl:ml-auto 2xl:ml-0">
          <LangToggle locale={locale} />
          {user ? (
            <>
              {user.staff && (
                <Link href="/admin" className="hidden rounded-full p-2.5 text-ink/70 hover:bg-ink/5 sm:inline-flex" title={labels.admin} aria-label={labels.admin}>
                  <Shield className="size-5" />
                </Link>
              )}
              <span className="hidden sm:contents">
                <ButtonLink href="/dashboard" variant="outline" size="sm" className="whitespace-nowrap">
                  <LayoutDashboard className="size-4" /> {labels.dashboard}
                </ButtonLink>
              </span>
              <button onClick={logout} className="hidden rounded-full p-2.5 text-ink/70 hover:bg-ink/5 sm:inline-flex" title="Log out" aria-label="Log out">
                <LogOut className="size-5" />
              </button>
            </>
          ) : (
            <Link href="/login" className={`${linkBase} hidden sm:inline-flex ${linkTone}`}>
              {labels.login}
            </Link>
          )}
          <span className="hidden sm:contents">
            <ButtonLink href={user ? "/create" : "/signup"} variant="coral" size="sm" className="whitespace-nowrap">
              {labels.start}
            </ButtonLink>
          </span>
          <button className={`rounded-full p-2.5 xl:hidden ${onDark ? "text-white hover:bg-white/10" : "hover:bg-ink/5"}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu">
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-line bg-paper px-4 pb-6 pt-3 xl:hidden">
          <form onSubmit={submit} className="mb-3 lg:hidden xl:block" role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} className="h-12 w-full rounded-2xl border border-line bg-white px-4 text-base outline-none focus:border-brand" />
          </form>
          <nav className="grid gap-1" aria-label="Mobile">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-xl px-3 py-3 text-lg font-semibold hover:bg-ink/5">
                {l.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/dashboard" className="rounded-xl px-3 py-3 text-lg font-semibold hover:bg-ink/5">{labels.dashboard}</Link>
                {user.staff && <Link href="/admin" className="rounded-xl px-3 py-3 text-lg font-semibold hover:bg-ink/5">{labels.admin}</Link>}
                <button onClick={logout} className="rounded-xl px-3 py-3 text-left text-lg font-semibold hover:bg-ink/5">Log out</button>
              </>
            ) : (
              <Link href="/login" className="rounded-xl px-3 py-3 text-lg font-semibold hover:bg-ink/5">{labels.login}</Link>
            )}
          </nav>
          <ButtonLink href={user ? "/create" : "/signup"} variant="coral" className="mt-4 w-full">
            {labels.start}
          </ButtonLink>
        </div>
      )}
    </header>
  );
}
