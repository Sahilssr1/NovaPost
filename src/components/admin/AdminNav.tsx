"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, LogOut, Menu } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { AdminIcon as DynamicIcon } from "@/components/admin/AdminIcon";
import { cn } from "@/lib/client";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export type AdminNavItem = { href: string; label: string; icon: string; group?: string; count?: number };

/** How many things wait on that page. */
function Waiting({ n, dot }: { n?: number; dot?: boolean }) {
  if (!n) return null;
  if (dot) return <span className="absolute right-2 top-1.5 size-2 rounded-full bg-coral"><span className="sr-only">{n} waiting</span></span>;
  return <span className="relative ml-auto rounded-full bg-coral px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{n > 99 ? "99+" : n}<span className="sr-only"> waiting</span></span>;
}

function isOn(pathname: string, href: string, home: string) {
  return href === home ? pathname === home : pathname === href || pathname.startsWith(href + "/");
}

/** Dark sidebar on desktop, scrollable pill bar on phones and tablets. */
export function AdminNav({ items, user, siteUrl }: { items: AdminNavItem[]; user: { name: string; email: string; role: string }; siteUrl: string }) {
  const pathname = usePathname();
  const home = items[0]?.href ?? "/admin";
  // only the closest match is highlighted (/admin/creators/payouts shouldn't also light up /admin/creators)
  const active = items.filter((it) => isOn(pathname, it.href, home)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.href = siteUrl;
  }
  // desktop sidebar can shrink to icons only (remembered on this device)
  const [closed, setClosed] = useState(false);
  useEffect(() => setClosed(localStorage.getItem("kx-admin-nav") === "closed"), []);
  function toggle() {
    setClosed((c) => {
      localStorage.setItem("kx-admin-nav", c ? "open" : "closed");
      return !c;
    });
  }
  const bar = useRef<HTMLElement>(null);
  const side = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && bar.current) bar.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
    // keep the current page visible in the desktop sidebar (lower items sit below its scroll)
    const s = side.current, cur = s?.querySelector<HTMLElement>('[aria-current="page"]');
    if (s && cur && (cur.offsetTop < s.scrollTop || cur.offsetTop + cur.offsetHeight > s.scrollTop + s.clientHeight)) {
      s.scrollTo({ top: cur.offsetTop - s.clientHeight / 2 });
    }
  }, [pathname]);

  const groups = items.reduce<Record<string, AdminNavItem[]>>((acc, it) => {
    (acc[it.group ?? ""] ??= []).push(it);
    return acc;
  }, {});

  return (
    <>
      {/* desktop sidebar */}
      <aside
        data-closed={closed ? "true" : undefined}
        className={cn("peer fixed inset-y-3 left-3 z-40 hidden flex-col overflow-hidden rounded-3xl bg-night text-white shadow-xl transition-[width] duration-200 lg:flex", closed ? "w-[72px]" : "w-[232px]")}
      >
        <div className={cn("flex items-center gap-2 pb-5 pt-5", closed ? "flex-col px-2" : "px-4")}>
          <button
            type="button"
            onClick={toggle}
            aria-label={closed ? "Open the menu" : "Close the menu"}
            aria-expanded={!closed}
            title={closed ? "Open the menu" : "Close the menu"}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white"
          >
            <Menu className="size-[18px]" />
          </button>
          <Link href={home} className="flex min-w-0 items-center gap-2" title="Overview">
            <LogoMark className="h-7 w-auto shrink-0" tone="light" />
            {!closed && (
              <span className="font-logo text-base font-semibold tracking-tight">
                kalavi<span className="text-coral">x</span>
              </span>
            )}
          </Link>
          {!closed && <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/60">Admin</span>}
        </div>
        <nav ref={side} aria-label="Admin sections" className="relative flex-1 space-y-4 overflow-y-auto px-3 pb-3 scrollbar-none">
          {Object.entries(groups).map(([group, list]) => (
            <div key={group || "main"}>
              {group && (closed ? <div className="mx-3 mb-2 border-t border-white/10" /> : <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/35">{group}</p>)}
              <ul className="space-y-0.5">
                {list.map((it) => {
                  const on = it.href === active;
                  return (
                    <li key={it.href}>
                      <Link
                        href={it.href}
                        aria-current={on ? "page" : undefined}
                        title={closed ? it.label : undefined}
                        className={cn("group relative flex items-center gap-2.5 rounded-xl py-2 text-[13px]", closed ? "justify-center px-0" : "px-3", " font-medium transition", on ? "bg-brand text-white shadow-[0_6px_16px_-6px_rgba(121,85,233,0.7)]" : "text-white/65 hover:bg-white/[0.07] hover:text-white")}
                      >
                        <span className={cn("grid size-6 shrink-0 place-items-center rounded-lg transition", on ? "bg-white/20" : "bg-white/[0.06] group-hover:bg-white/10")}>
                          <DynamicIcon name={it.icon} className="size-3.5" />
                        </span>
                        {closed ? <span className="sr-only">{it.label}</span> : <span className="truncate">{it.label}</span>}
                        <Waiting n={it.count} dot={closed} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="space-y-1.5 border-t border-white/10 p-3">
          <ThemeSwitch onDark withLabels={!closed} className={closed ? "flex-col" : undefined} />
          <a href={siteUrl} title={closed ? "Back to site" : undefined} className={cn("flex items-center gap-2.5 rounded-xl py-2 text-[13px] font-medium text-white/65 hover:bg-white/[0.07] hover:text-white", closed ? "justify-center" : "px-3")}>
            <ArrowLeft className="size-3.5" /> {closed ? <span className="sr-only">Back to site</span> : "Back to site"}
          </a>
          <div className={cn("flex items-center gap-2.5 rounded-2xl bg-white/[0.06] py-2", closed ? "flex-col px-1" : "px-2.5")} title={closed ? user.name : undefined}>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-[#B455E9] text-xs font-bold">{user.name.slice(0, 1).toUpperCase()}</span>
            <div className={cn("min-w-0 flex-1", closed && "sr-only")}>
              <p className="truncate text-[13px] font-semibold">{user.name}</p>
              <p className="truncate text-[11px] text-white/45">{user.role === "ADMIN" ? "Administrator" : "Editor"}</p>
            </div>
            <button onClick={logout} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Log out" title="Log out">
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* phone / tablet top bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-white lg:hidden">
        <div className="flex items-center gap-2 px-4 pt-3">
          <Link href={home} className="flex items-center gap-2">
            <LogoMark className="h-7 w-auto" />
            <span className="font-logo text-base font-semibold">
              kalavi<span className="text-brand">x</span>
            </span>
          </Link>
          <span className="rounded-md bg-ink/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">Admin</span>
          <ThemeSwitch className="ml-auto" />
          <a href={siteUrl} className="whitespace-nowrap rounded-lg p-2 text-sm font-semibold text-muted hover:text-ink sm:p-0" aria-label="Back to site" title="Back to site">
            <ArrowLeft className="size-4 sm:hidden" aria-hidden />
            <span className="hidden sm:inline">Back to site</span>
          </a>
          <button onClick={logout} className="-mr-2 rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Log out" title="Log out">
            <LogOut className="size-4" />
          </button>
        </div>
        <nav ref={bar} aria-label="Admin sections" className="overflow-x-auto px-4 py-2.5 scrollbar-none">
          <ul className="flex w-max gap-1">
            {items.map((it) => {
              const on = it.href === active;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={on ? "page" : undefined}
                    className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition", on ? "bg-brand text-white" : "text-ink/70 hover:bg-paper")}
                  >
                    <DynamicIcon name={it.icon} className="size-3.5" /> {it.label} <Waiting n={it.count} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
    </>
  );
}
