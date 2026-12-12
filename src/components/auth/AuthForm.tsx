"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/client";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setErrors({});
    try {
      await api(`/api/auth/${mode}`, { method: "POST", json: mode === "login" ? { email: form.email, password: form.password } : form });
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      const e2 = err as ApiError;
      const issues = (e2.data as { issues?: { fieldErrors?: Record<string, string[]> } })?.issues?.fieldErrors;
      if (issues) setErrors(Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, v[0]])));
      else setError(e2.message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {mode === "signup" && (
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <Input id="name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
      )}
      <Field label="Email" htmlFor="email" error={errors.email}>
        <Input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      </Field>
      <Field label="Password" htmlFor="password" error={errors.password} hint={mode === "signup" ? "At least 8 characters with a letter and a number." : undefined}>
        <div className="relative">
          <Input id="password" type={show ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required className="pr-11" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        {mode === "login" ? "Log in" : "Create free account"}
      </Button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>New to Kalavix? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold text-brand">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold text-brand">Log in</Link></>
        )}
      </p>
    </form>
  );
}

export function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[1100px] items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:py-16">
      <div className="hidden lg:block">
        <div className="relative aspect-square overflow-hidden rounded-[2.5rem] bg-brand p-10 text-white">
          <div className="absolute -right-16 -top-16 size-72 rounded-full bg-sun" />
          <div className="absolute -bottom-24 -left-10 size-80 rounded-full bg-coral" />
          <div className="relative flex h-full flex-col justify-end">
            <p className="font-display text-5xl font-extrabold leading-none">Design it.<br />Post it.<br /><span className="text-sun">Grow it.</span></p>
            <p className="mt-4 max-w-sm text-white/80">Festival wishes, offers and ads for your business — ready in minutes.</p>
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-md rounded-[2rem] bg-white p-8 shadow-card ring-1 ring-ink/5">
        <h1 className="font-display text-3xl font-extrabold">{title}</h1>
        <p className="mb-6 mt-1 text-muted">{sub}</p>
        {children}
      </div>
    </div>
  );
}
