"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Briefcase, Building2, Coins, Crown, Download, Eye, EyeOff, Languages, Lock, LogOut, Mail, Palette, Phone, ShieldCheck, Sparkles, User, Layers } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { ThemePicker } from "./ThemePicker";

type U = { name: string; email: string; locale: "en" | "hi"; phone: string; company: string; jobRole: string };
type Meta = { planName: string; paid: boolean; since: string; credits: number; designs: number; downloads: number; kits: number };

const ROLES = ["Business owner", "Marketer", "Designer", "Social media manager", "Agency", "Student"];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "K";
}

function Card({ icon: Icon, title, sub, children, className, id }: { icon: typeof User; title: string; sub?: string; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-24 rounded-3xl border border-line bg-white p-5 sm:p-6", className)}>
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon className="size-5" /></span>
        <div>
          <h2 className="font-display text-lg font-bold leading-tight">{title}</h2>
          {sub && <p className="text-sm text-muted">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Row({ label, hint, icon: Icon, children }: { label: string; hint?: string; icon?: typeof User; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        {Icon && <Icon className="size-3.5 text-muted" />}
        {label}
      </span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}
const STRENGTH = [
  { label: "Too short", bar: "bg-line" },
  { label: "Weak", bar: "bg-coral" },
  { label: "Okay", bar: "bg-sun" },
  { label: "Good", bar: "bg-[#12B76A]" },
  { label: "Strong", bar: "bg-[#12B76A]" },
];

export function SettingsForms({ user, meta }: { user: U; meta: Meta }) {
  const [p, setP] = useState(user);
  const [saved, setSaved] = useState(user);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");
  const toast = useToast();
  const router = useRouter();

  const dirty = useMemo(() => (Object.keys(p) as (keyof U)[]).some((k) => p[k] !== saved[k]), [p, saved]);
  const score = pw.next ? strength(pw.next) : 0;

  const saveProfile = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (p.name.trim().length < 2) return toast.error(new Error("Please enter your name (at least 2 letters)."));
    setSaving(true);
    try {
      await api("/api/account", { method: "PATCH", json: { name: p.name, phone: p.phone, company: p.company, jobRole: p.jobRole, locale: p.locale } });
      if (p.locale !== saved.locale) await api("/api/locale", { method: "POST", json: { locale: p.locale } });
      setSaved(p);
      toast.success("Profile saved");
      router.refresh();
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
    }
  };
  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError("");
    if (pw.next !== pw.confirm) return setPwError("The new passwords don't match.");
    setPwBusy(true);
    try {
      await api("/api/account/password", { method: "POST", json: { current: pw.current, next: pw.next } });
      setPw({ current: "", next: "", confirm: "" });
      toast.success("Password changed");
    } catch (err) {
      setPwError((err as Error).message);
    } finally {
      setPwBusy(false);
    }
  };
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const stats = [
    { label: "Credits", value: meta.credits.toLocaleString("en-IN"), icon: Coins, href: "/dashboard/credits" },
    { label: "Designs", value: meta.designs.toLocaleString("en-IN"), icon: Layers, href: "/dashboard" },
    { label: "Downloads", value: meta.downloads.toLocaleString("en-IN"), icon: Download, href: "/dashboard/downloads" },
    { label: "Brand kits", value: meta.kits.toLocaleString("en-IN"), icon: Palette, href: "/brand" },
  ];

  return (
    <div className="space-y-6 pb-24">
      {/* Profile header */}
      <section className="overflow-hidden rounded-3xl border border-line bg-white">
        <div className="relative h-28 bg-[linear-gradient(120deg,#4A2FC0,#7955E9_45%,#FF6B4A)] sm:h-32">
          <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)] [background-size:18px_18px]" />
          <div className="absolute -right-10 -top-16 size-56 rounded-full bg-sun/30 blur-3xl" />
        </div>
        <div className="px-5 pb-5 sm:px-6">
          <div className="relative -mt-12 flex flex-wrap items-end gap-4">
            <div className="grid size-24 shrink-0 place-items-center rounded-[1.75rem] bg-gradient-to-br from-[#FFD447] to-[#FF9F43] font-display text-3xl font-extrabold text-[#3A2400] shadow-lift ring-4 ring-[var(--surface,#fff)]">
              {initials(p.name || user.name)}
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <h2 className="truncate font-display text-2xl font-extrabold">{saved.name}</h2>
              <p className="flex items-center gap-1.5 truncate text-sm text-muted"><Mail className="size-3.5" /> {user.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", meta.paid ? "bg-sun-soft text-[#7A5B00]" : "bg-paper text-muted ring-1 ring-line")}>
                {meta.paid ? <Crown className="size-4" /> : <Sparkles className="size-4" />} {meta.planName} plan
              </span>
              {meta.since && <span className="rounded-full bg-paper px-3 py-1 text-sm text-muted ring-1 ring-line">Member since {meta.since}</span>}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {stats.map((s) => (
              <Link key={s.label} href={s.href} className="group flex items-center gap-3 rounded-2xl border border-line bg-paper px-3.5 py-3 transition hover:border-brand/40">
                <s.icon className="size-5 text-brand" />
                <span className="min-w-0">
                  <span className="block font-display text-lg font-extrabold leading-none">{s.value}</span>
                  <span className="text-xs text-muted group-hover:text-ink">{s.label}</span>
                </span>
              </Link>
            ))}
          </div>
          {!meta.paid && (
            <Link href="/pricing" className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-semibold text-brand-deep hover:bg-brand/15">
              <span className="flex items-center gap-2"><Crown className="size-4" /> Get monthly credits and Premium templates with a membership</span>
              <span aria-hidden>→</span>
            </Link>
          )}
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Profile details */}
        <form id="profile" onSubmit={saveProfile} className="contents">
          <Card icon={User} title="Profile details" sub="Shown on your account and invoices.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Row label="Full name" icon={User}>
                  <Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} minLength={2} maxLength={80} required autoComplete="name" />
                </Row>
              </div>
              <div className="sm:col-span-2">
                <Row label="Email" icon={Mail} hint="To change your email, contact support.">
                  <div className="relative">
                    <Input value={user.email} disabled className="pr-28" />
                    <span className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full bg-mint-soft px-2 py-0.5 text-xs font-bold text-[#0F6B4F]"><BadgeCheck className="size-3.5" /> Verified</span>
                  </div>
                </Row>
              </div>
              <Row label="Phone" icon={Phone}>
                <div className="flex">
                  <span className="grid h-11 place-items-center rounded-l-xl border border-r-0 border-line bg-paper px-3 text-sm font-semibold text-muted">+91</span>
                  <Input value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} maxLength={20} inputMode="tel" autoComplete="tel-national" placeholder="98xxxxxxxx" className="rounded-l-none" />
                </div>
              </Row>
              <Row label="Business / company" icon={Building2}>
                <Input value={p.company} onChange={(e) => setP({ ...p, company: e.target.value })} maxLength={80} autoComplete="organization" placeholder="Sharma Sweets" />
              </Row>
              <div className="sm:col-span-2">
                <Row label="Your role" icon={Briefcase}>
                  <Input value={p.jobRole} onChange={(e) => setP({ ...p, jobRole: e.target.value })} maxLength={60} placeholder="Owner, marketer, designer…" />
                </Row>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setP({ ...p, jobRole: r })}
                      aria-pressed={p.jobRole === r}
                      className={cn("rounded-full border px-3 py-1 text-xs font-semibold transition", p.jobRole === r ? "border-brand bg-brand text-white" : "border-line bg-paper text-muted hover:border-brand/40 hover:text-ink")}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </form>

        <div className="space-y-6">
          {/* Language */}
          <Card icon={Languages} title="Language" sub="Menus and labels across Kalavix.">
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Language">
              {([
                { v: "en", big: "Aa", label: "English" },
                { v: "hi", big: "अ", label: "हिन्दी" },
              ] as const).map((l) => {
                const on = p.locale === l.v;
                return (
                  <button
                    key={l.v}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setP({ ...p, locale: l.v })}
                    className={cn("flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition", on ? "border-brand ring-4 ring-brand/15" : "border-line hover:border-ink/30")}
                  >
                    <span className={cn("grid size-11 place-items-center rounded-xl font-display text-xl font-extrabold", on ? "bg-brand text-white" : "bg-paper text-ink", l.v === "hi" && "hindi")}>{l.big}</span>
                    <span className={cn("font-semibold", l.v === "hi" && "hindi")}>{l.label}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Security */}
          <Card icon={ShieldCheck} title="Password" sub="Use at least 8 characters.">
            <form onSubmit={changePassword} className="space-y-4">
              <Row label="Current password" icon={Lock}>
                <Input type={showPw ? "text" : "password"} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required autoComplete="current-password" />
              </Row>
              <Row label="New password">
                <div className="relative">
                  <Input type={showPw ? "text" : "password"} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} minLength={8} required autoComplete="new-password" className="pr-11" />
                  <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink" aria-label={showPw ? "Hide passwords" : "Show passwords"}>
                    {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Row>
              {pw.next && (
                <div aria-live="polite">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= score ? STRENGTH[score].bar : "bg-line")} />)}
                  </div>
                  <p className="mt-1 text-xs text-muted">Strength: <span className="font-semibold text-ink">{STRENGTH[pw.next.length < 8 ? 0 : score].label}</span></p>
                </div>
              )}
              <Row label="Confirm new password">
                <Input type={showPw ? "text" : "password"} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} minLength={8} required autoComplete="new-password" />
              </Row>
              {pwError && <p className="text-sm font-medium text-coral">{pwError}</p>}
              <Button type="submit" loading={pwBusy} variant="dark">Update password</Button>
            </form>
          </Card>
        </div>
      </div>

      <ThemePicker />

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-white p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-coral-soft text-coral"><LogOut className="size-5" /></span>
          <div>
            <h2 className="font-display text-lg font-bold leading-tight">Log out</h2>
            <p className="text-sm text-muted">Sign out of Kalavix on this device.</p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={logout} className="!text-coral"><LogOut className="size-4" /> Log out</Button>
      </section>

      {/* Save bar: appears when profile or language changed */}
      <div className={cn("fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 transition duration-300 lg:bottom-6", dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0")} aria-hidden={!dirty}>
        <div className="flex w-full max-w-xl items-center gap-3 rounded-2xl bg-night p-2.5 pl-4 text-white shadow-lift ring-1 ring-white/10">
          <span className="flex-1 text-sm font-semibold">You have unsaved changes</span>
          <button type="button" onClick={() => setP(saved)} className="rounded-xl px-3 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white" tabIndex={dirty ? 0 : -1}>Discard</button>
          <Button type="submit" form="profile" loading={saving} size="sm" tabIndex={dirty ? 0 : -1}>Save changes</Button>
        </div>
      </div>
    </div>
  );
}
