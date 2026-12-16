"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, LogOut } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { AdminIcon as DynamicIcon } from "@/components/admin/AdminIcon";
import { cn } from "@/lib/client";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export type AdminNavItem = { href: string; label: string; icon: string; group?: string };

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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col bg-night text-white lg:flex">
        <Link href={home} className="flex items-center gap-2.5 px-6 pb-6 pt-6">
          <LogoMark className="h-8 w-auto" tone="light" />
          <span className="font-logo text-lg font-semibold tracking-tight">
            kalavi<span className="text-coral">x</span>
          </span>
          <span className="ml-auto rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/70">Admin</span>
        </Link>
        <nav ref={side} aria-label="Admin sections" className="relative flex-1 space-y-5 overflow-y-auto px-3">
          {Object.entries(groups).map(([group, list]) => (
            <div key={group || "main"}>
              {group && <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/40">{group}</p>}
              <ul className="space-y-0.5">
                {list.map((it) => {
                  const on = it.href === active;
                  return (
                    <li key={it.href}>
                      <Link
                        href={it.href}
                        aria-current={on ? "page" : undefined}
                        className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition", on ? "bg-[#fff] text-night dark:bg-white/15 dark:text-white" : "text-white/70 hover:bg-white/10 hover:text-white")}
                      >
                        <DynamicIcon name={it.icon} className="size-[18px]" />
                        {it.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-3">
          <ThemeSwitch onDark withLabels />
          <a href={siteUrl} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 hover:bg-white/10 hover:text-white">
            <ArrowLeft className="size-[18px]" /> Back to site
          </a>
          <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold">{user.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-white/50">{user.role === "ADMIN" ? "Administrator" : "Editor"}</p>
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
                    className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold transition", on ? "bg-night text-white dark:bg-white/15" : "text-ink/70 hover:bg-paper")}
                  >
                    <DynamicIcon name={it.icon} className="size-4" /> {it.label}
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
