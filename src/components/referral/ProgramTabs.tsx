"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BadgePercent, Gift, MapPin } from "lucide-react";
import { cn } from "@/lib/client";
import { referralText } from "@/lib/i18n-referral";
import type { Locale } from "@/lib/i18n";

const TABS = [
  { href: "/dashboard/refer", key: "tab.refer", icon: Gift },
  { href: "/dashboard/refer/affiliate", key: "tab.affiliate", icon: BadgePercent },
  { href: "/dashboard/refer/ambassador", key: "tab.ambassador", icon: MapPin },
] as const;

export function ProgramTabs({ locale }: { locale: Locale }) {
  const t = referralText(locale), path = usePathname();
  return (
    <nav aria-label={t("nav.label")} className="mb-6 grid grid-cols-3 gap-2 sm:flex">
      {TABS.map((x) => {
        const on = path === x.href;
        return (
          <Link key={x.href} href={x.href} aria-current={on ? "page" : undefined} className={cn("flex min-w-0 flex-col items-center gap-1 rounded-2xl border px-2 py-2.5 text-center text-xs font-semibold transition sm:flex-row sm:gap-2 sm:px-4 sm:text-sm", on ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-white text-muted hover:border-ink/30 hover:text-ink")}>
            <x.icon className="size-4 shrink-0" /> <span className="min-w-0">{t(x.key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
