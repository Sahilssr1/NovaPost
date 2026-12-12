"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

type U = { name: string; email: string; locale: "en" | "hi"; phone: string; company: string; jobRole: string };

export function SettingsForms({ user }: { user: U }) {
  const [p, setP] = useState(user);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState("");
  const toast = useToast();
  const router = useRouter();

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/account", { method: "PATCH", json: { name: p.name, phone: p.phone, company: p.company, jobRole: p.jobRole, locale: p.locale } });
      if (p.locale !== user.locale) await api("/api/locale", { method: "POST", json: { locale: p.locale } });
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

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="rounded-3xl border border-line bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">Profile</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Full name"><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} minLength={2} maxLength={80} required autoComplete="name" /></Field></div>
          <div className="sm:col-span-2"><Field label="Email" hint="Contact support to change your email."><Input value={p.email} disabled /></Field></div>
          <Field label="Phone"><Input value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} maxLength={20} inputMode="tel" autoComplete="tel" /></Field>
          <Field label="Business / company"><Input value={p.company} onChange={(e) => setP({ ...p, company: e.target.value })} maxLength={80} autoComplete="organization" /></Field>
          <div className="sm:col-span-2"><Field label="Your role"><Input value={p.jobRole} onChange={(e) => setP({ ...p, jobRole: e.target.value })} maxLength={60} placeholder="Owner, marketer, designer…" /></Field></div>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-semibold">Language</p>
            <div className="flex w-fit rounded-xl border border-line bg-white p-1" role="group" aria-label="Language">
              {(["en", "hi"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={p.locale === l} onClick={() => setP({ ...p, locale: l })} className={cn("rounded-lg px-4 py-1.5 text-sm font-semibold", p.locale === l ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                  {l === "en" ? "English" : "हिन्दी"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Button type="submit" loading={saving} className="mt-5">Save profile</Button>
      </form>

      <div className="space-y-6">
        <form onSubmit={changePassword} className="rounded-3xl border border-line bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Change password</h2>
          <div className="mt-4 grid gap-4">
            <Field label="Current password"><Input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required autoComplete="current-password" /></Field>
            <Field label="New password" hint="At least 8 characters."><Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} minLength={8} required autoComplete="new-password" /></Field>
            <Field label="Confirm new password" error={pwError}><Input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} minLength={8} required autoComplete="new-password" /></Field>
          </div>
          <Button type="submit" loading={pwBusy} variant="dark" className="mt-5">Update password</Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-white p-5 sm:p-6">
          <div>
            <h2 className="font-display text-lg font-bold">Log out</h2>
            <p className="text-sm text-muted">Sign out of Kalavix on this device.</p>
          </div>
          <Button type="button" variant="outline" onClick={logout} className="!text-coral"><LogOut className="size-4" /> Log out</Button>
        </div>
      </div>
    </div>
  );
}
