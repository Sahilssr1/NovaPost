"use client";
import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Coins, Plus, Home, FolderOpen, LayoutTemplate, BadgeCheck, MoreHorizontal, Bell, PartyPopper, Store, Clapperboard, Sparkles, Crown, Upload, Download, Heart,
  Settings, Shield, LogOut, Languages, CalendarDays, X, ChevronRight, UserRound, Contrast, LifeBuoy, Receipt, Palette,
} from "lucide-react";
import { cn } from "@/lib/client";
import { LogoMark } from "./Logo";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export type RailUser = { name: string; email: string; staff: boolean; plan: string; credits: number };
export type RailNotice = { id: string; title: string; body: string; href: string; date: string };
type Labels = Record<"create" | "home" | "projects" | "templates" | "brand" | "more" | "festivals" | "business" | "video" | "ai" | "pricing" | "uploads" | "downloads" | "favorites" | "settings" | "admin" | "logout" | "notifications", string>;

/**
 * Signed-in navigation: a slim icon rail on tablets/desktops, a bottom tab bar
 * on phones. Popovers (More, notifications, account) close on outside click/Esc.
 */
export function AppRail({ user, labels, notices, locale }: { user: RailUser; labels: Labels; notices: RailNotice[]; locale: "en" | "hi" }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState<null | "more" | "bell" | "me">(null);
  const railRef = useRef<HTMLElement>(null);
  useEffect(() => setMenu(null), [pathname]);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => !(e.target as HTMLElement).closest("[data-rail-pop],[data-rail-trigger]") && setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const items = [
    { href: "/", label: labels.home, icon: Home },
    { href: "/dashboard", label: labels.projects, icon: FolderOpen, exact: true },
    { href: "/templates", label: labels.templates, icon: LayoutTemplate },
    { href: "/dashboard/brand", label: labels.brand, icon: BadgeCheck },
  ];
  const isActive = (i: (typeof items)[number]) => (i.exact ? pathname === i.href : active(i.href));
  const toggle = (m: "more" | "bell" | "me") => setMenu((cur) => (cur === m ? null : m));
  const initial = (user.name || user.email).trim()[0]?.toUpperCase() ?? "U";

  return (
    <>
      {/* ---------- desktop / tablet rail ---------- */}
      <nav ref={railRef} aria-label="Main" className="fixed inset-y-0 left-0 z-50 hidden w-[76px] flex-col items-center border-r border-line/70 bg-white py-3 md:flex">
        <Link href="/" className="mb-3" aria-label="Kalavix home">
          <LogoMark className="size-9" />
        </Link>
        <Link href="/create" className="group mb-1 flex flex-col items-center gap-1 text-[11px] font-semibold text-ink/80" aria-label={labels.create}>
          <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-brand to-[#9B7BFF] text-white shadow-[0_8px_20px_-8px_rgb(121_85_233/0.8)] transition group-hover:scale-105">
            <Plus className="size-5" strokeWidth={2.6} />
          </span>
          {labels.create}
        </Link>
        <div className="my-2 h-px w-8 bg-line" />
        <div className="flex flex-1 flex-col items-center gap-1 overflow-y-auto">
          {items.map((i) => (
            <RailLink key={i.href} href={i.href} label={i.label} icon={i.icon} active={isActive(i)} />
          ))}
          <RailButton label={labels.more} icon={MoreHorizontal} active={menu === "more"} onClick={() => toggle("more")} />
        </div>
        <div className="flex flex-col items-center gap-2 pt-2">
          <button data-rail-trigger type="button" onClick={() => toggle("bell")} aria-label={labels.notifications} aria-expanded={menu === "bell"} className="relative grid size-10 place-items-center rounded-xl text-ink/70 hover:bg-ink/5 hover:text-ink">
            <Bell className="size-5" />
            {notices.length > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-coral ring-2 ring-white" />}
          </button>
          <button data-rail-trigger type="button" onClick={() => toggle("me")} aria-label="Account" aria-expanded={menu === "me"} className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-coral to-[#FF9F43] text-sm font-bold text-white ring-2 ring-white transition hover:scale-105">
            {initial}
          </button>
          <RailLogout label={labels.logout} />
        </div>
      </nav>

      {/* ---------- phone bottom bar ---------- */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <MobileTab href="/" label={labels.home} icon={Home} active={active("/")} />
        <MobileTab href="/templates" label={labels.templates} icon={LayoutTemplate} active={active("/templates")} />
        <Link href="/create" aria-label={labels.create} className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10.5px] font-semibold text-ink/80">
          <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-brand to-[#9B7BFF] text-white shadow-lg">
            <Plus className="size-5" strokeWidth={2.6} />
          </span>
        </Link>
        <MobileTab href="/dashboard" label={labels.projects} icon={FolderOpen} active={pathname === "/dashboard"} />
        <button data-rail-trigger type="button" onClick={() => toggle("more")} aria-expanded={menu === "more"} className={cn("flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-semibold", menu === "more" ? "text-brand" : "text-ink/70")}>
          <MoreHorizontal className="size-5" />
          {labels.more}
        </button>
      </nav>

      {/* ---------- popovers ---------- */}
      {menu === "more" && (
        <Popover onClose={() => setMenu(null)} title={labels.more}>
          <Link href="/dashboard/settings" className="mb-2 flex items-center gap-3 rounded-2xl bg-paper p-2.5 md:hidden">
            <Avatar initial={initial} className="size-10 text-base" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted" />
          </Link>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-2">
            <Tile href="/festivals" icon={PartyPopper} label={labels.festivals} tint="bg-coral/10 text-coral" />
            <Tile href="/business" icon={Store} label={labels.business} tint="bg-brand/10 text-brand" />
            <Tile href="/templates?kind=VIDEO" icon={Clapperboard} label={labels.video} tint="bg-purple-100 text-purple-700" />
            {FEATURES.aiDesign && <Tile href="/ai" icon={Sparkles} label={labels.ai} tint="bg-sun/30 text-amber-700" />}
            <Tile href="/dashboard/favorites" icon={Heart} label={labels.favorites} tint="bg-pink-100 text-pink-600" />
            <Tile href="/dashboard/uploads" icon={Upload} label={labels.uploads} tint="bg-mint/60 text-emerald-700" />
            <Tile href="/dashboard/downloads" icon={Download} label={labels.downloads} tint="bg-sky-100 text-sky-700" />
            <Tile href="/dashboard/credits" icon={Coins} label={`${user.credits} credits`} tint="bg-sun-soft text-[#8A5A00]" />
            <Tile href="/pricing" icon={Crown} label={labels.pricing} tint="bg-amber-100 text-amber-700" />
            <Tile href="/dashboard/brand" icon={BadgeCheck} label={labels.brand} tint="bg-indigo-100 text-indigo-700" className="md:hidden" />
          </div>
          <div className="mt-3 grid gap-0.5 border-t border-line pt-2 md:hidden">
            <div className="flex items-center gap-2.5 px-2.5 py-1.5 text-sm font-medium">
              <Contrast className="size-4 text-muted" /> Theme
              <ThemeSwitch className="ml-auto" />
            </div>
            <MenuLink href="/dashboard/settings" icon={Settings} label={labels.settings} />
            {user.staff && <MenuLink href="/admin" icon={Shield} label={labels.admin} />}
            <LocaleSwitch locale={locale} />
            <LogoutButton label={labels.logout} />
          </div>
        </Popover>
      )}
      {menu === "bell" && (
        <Popover onClose={() => setMenu(null)} title={labels.notifications} anchor="bottom">
          {notices.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">You&apos;re all caught up.</p>
          ) : (
            <ul className="space-y-1">
              {notices.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} className="flex gap-3 rounded-xl p-2.5 hover:bg-paper">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral/10 text-coral"><CalendarDays className="size-4" /></span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{n.title}</span>
                      <span className="block text-xs text-muted">{n.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Popover>
      )}
      {menu === "me" && (
        <Popover onClose={() => setMenu(null)} title="" anchor="bottom" wide>
          <AccountMenu user={user} initial={initial} labels={labels} locale={locale} />
        </Popover>
      )}
    </>
  );
}

/** Account menu on the avatar: who you are, where things live, theme, log out. */
function AccountMenu({ user, initial, labels, locale }: { user: RailUser; initial: string; labels: Labels; locale: "en" | "hi" }) {
  const row = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition hover:bg-paper";
  const Item = ({ href, icon: Icon, children }: { href: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) => (
    <Link href={href} className={row}>
      <Icon className="size-[18px] shrink-0 text-ink/70" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </Link>
  );
  return (
    <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <div className="px-4 pb-3 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Account</p>
        <Link href="/dashboard/settings" className="-mx-2 mt-2 flex items-center gap-3 rounded-2xl p-2 transition hover:bg-paper">
          <Avatar initial={initial} className="size-12 text-lg" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-base font-bold">{user.name}</span>
            <span className="block truncate text-xs text-muted">{user.email}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted" />
        </Link>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Link href="/dashboard/credits" className="rounded-xl bg-sun-soft px-3 py-2 text-[#5C3D00] transition hover:brightness-[0.97]">
            <span className="flex items-center gap-1.5 text-xs font-semibold"><Coins className="size-3.5" /> Credits</span>
            <strong className="text-lg tabular-nums">{user.credits}</strong>
          </Link>
          <Link href="/dashboard/subscription" className="rounded-xl bg-brand/10 px-3 py-2 text-brand transition hover:bg-brand/15">
            <span className="flex items-center gap-1.5 text-xs font-semibold"><Crown className="size-3.5" /> Plan</span>
            <strong className="block truncate text-lg">{user.plan}</strong>
          </Link>
        </div>
      </div>
      <div className="grid gap-0.5 border-t border-line p-2">
        <Item href="/dashboard/settings#profile" icon={UserRound}>Your account</Item>
        <Item href="/dashboard/settings" icon={Settings}>{labels.settings}</Item>
        <div className={`${row} hover:bg-transparent`}>
          <Contrast className="size-[18px] shrink-0 text-ink/70" />
          <span className="flex-1">Theme</span>
          <ThemeSwitch />
        </div>
        <LocaleSwitch locale={locale} big />
      </div>
      <div className="grid gap-0.5 border-t border-line p-2">
        <Item href="/pricing" icon={Crown}>Plans and pricing</Item>
        <Item href="/dashboard/credits" icon={Receipt}>Purchase history</Item>
        <Item href="/dashboard/creator" icon={Palette}>Sell your designs</Item>
        <Item href="/contact" icon={LifeBuoy}>Help and support</Item>
        {user.staff && <Item href="/admin" icon={Shield}>{labels.admin}</Item>}
      </div>
      <div className="border-t border-line p-2">
        <LogoutButton label={labels.logout} big />
      </div>
    </div>
  );
}

function Avatar({ initial, className }: { initial: string; className?: string }) {
  return <span className={cn("grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-coral to-[#FF9F43] font-bold text-white", className)}>{initial}</span>;
}

function RailLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: React.ComponentType<{ className?: string }>; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("group flex w-[68px] flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition", active ? "text-brand" : "text-ink/70 hover:text-ink")}>
      <span className={cn("grid size-9 place-items-center rounded-xl transition", active ? "bg-brand/10" : "group-hover:bg-ink/5")}>
        <Icon className="size-5" />
      </span>
      <span className="max-w-full truncate px-1">{label}</span>
    </Link>
  );
}

function RailButton({ label, icon: Icon, active, onClick }: { label: string; icon: React.ComponentType<{ className?: string }>; active: boolean; onClick: () => void }) {
  return (
    <button data-rail-trigger type="button" onClick={onClick} aria-expanded={active} className={cn("group flex w-[68px] flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition", active ? "text-brand" : "text-ink/70 hover:text-ink")}>
      <span className={cn("grid size-9 place-items-center rounded-xl transition", active ? "bg-brand/10" : "group-hover:bg-ink/5")}>
        <Icon className="size-5" />
      </span>
      {label}
    </button>
  );
}

function MobileTab({ href, label, icon: Icon, active }: { href: string; label: string; icon: React.ComponentType<{ className?: string }>; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center justify-center gap-0.5 py-2 text-[10.5px] font-semibold", active ? "text-brand" : "text-ink/70")}>
      <Icon className="size-5" />
      <span className="max-w-full truncate px-1">{label}</span>
    </Link>
  );
}

function Popover({ children, title, onClose, anchor = "top", wide }: { children: React.ReactNode; title: string; onClose: () => void; anchor?: "top" | "bottom"; wide?: boolean }) {
  return (
    <div
      data-rail-pop
      role="dialog"
      aria-label={title || "Account"}
      className={cn(
        "fixed z-[60] rounded-3xl border border-line bg-white shadow-[0_30px_80px_-20px_rgba(20,16,60,0.35)]",
        wide ? "w-[min(92vw,340px)] overflow-hidden p-0" : "w-[min(92vw,320px)] p-3",
        "inset-x-3 bottom-[76px] mx-auto md:inset-x-auto md:left-[86px] md:mx-0",
        anchor === "top" ? "md:bottom-auto md:top-24" : "md:bottom-4",
      )}
    >
      {title && (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-display text-base font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-muted hover:bg-ink/5"><X className="size-4" /></button>
        </div>
      )}
      {children}
    </div>
  );
}

function Tile({ href, icon: Icon, label, tint, className }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; tint: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center text-xs font-semibold hover:bg-paper sm:flex-row sm:text-left", className)}>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tint)}><Icon className="size-[18px]" /></span>
      <span className="leading-tight">{label}</span>
    </Link>
  );
}

function MenuLink({ href, icon: Icon, label }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium hover:bg-paper">
      <Icon className="size-4 text-muted" /> {label}
    </Link>
  );
}

function LocaleSwitch({ locale, big }: { locale: "en" | "hi"; big?: boolean }) {
  const router = useRouter();
  const next = locale === "en" ? "hi" : "en";
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/locale", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale: next }) });
        router.refresh();
      }}
      className={big ? "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium hover:bg-paper" : "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium hover:bg-paper"}
    >
      <Languages className={big ? "size-[18px] text-ink/70" : "size-4 text-muted"} /> {next === "hi" ? "हिन्दी में देखें" : "View in English"}
    </button>
  );
}

/** Always-visible log out at the foot of the desktop rail. */
function RailLogout({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      title={label}
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
      className="flex w-[68px] flex-col items-center gap-0.5 rounded-xl py-1 text-[10.5px] font-semibold text-ink/60 transition hover:bg-coral/5 hover:text-coral"
    >
      <LogOut className="size-[18px]" />
      {label}
    </button>
  );
}

function LogoutButton({ label, big }: { label: string; big?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
      className={cn("flex w-full items-center rounded-xl text-left font-medium text-coral hover:bg-coral/5", big ? "gap-3 px-3 py-2.5 text-[15px]" : "gap-2.5 px-2.5 py-2 text-sm")}
    >
      <LogOut className={big ? "size-[18px]" : "size-4"} /> {label}
    </button>
  );
}
