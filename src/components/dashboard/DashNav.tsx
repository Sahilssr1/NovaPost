"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { cn } from "@/lib/client";

export function DashNav({ tabs }: { tabs: { href: string; label: string; icon: string }[] }) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  // keep the current tab visible when the bar scrolls sideways on phones
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && ref.current) ref.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
  }, [pathname]);
  return (
    <nav ref={ref} aria-label="Dashboard sections" className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1 rounded-2xl border border-line bg-white p-1 shadow-card">
        {tabs.map((t) => {
          const on = t.href === "/dashboard" ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={cn("flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition", on ? "bg-ink text-white" : "text-ink/70 hover:bg-paper hover:text-ink")}
              >
                <DynamicIcon name={t.icon} className="size-4" /> {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
