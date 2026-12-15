"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/client";

const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. Try again, or use your email below.",
  google_expired: "That sign-in link expired. Please try Continue with Google again.",
  google_failed: "We couldn't sign you in with Google. Please try again.",
  google_unverified: "Your Google email isn't verified yet. Verify it with Google, or use your email below.",
  google_busy: "Too many attempts. Please wait a few minutes and try again.",
  google_off: "Google sign-in isn't available right now. Please use your email.",
  suspended: "This account has been suspended. Contact support.",
  signups_closed: "New sign-ups are temporarily closed.",
};

/** Google's multi-colour "G" (as required by Google's sign-in branding rules). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.5z" />
    </svg>
  );
}

export function AuthForm({ mode, google = false }: { mode: "login" | "signup"; google?: boolean }) {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(() => GOOGLE_ERRORS[sp.get("error") ?? ""] ?? null);
  const [leaving, setLeaving] = useState(false);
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
      {google && (
        <>
          <a
            href={`/api/auth/google${next ? `?next=${encodeURIComponent(safeNext)}` : ""}`}
            onClick={() => setLeaving(true)}
            aria-busy={leaving}
            className={`flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-white text-[15px] font-semibold text-ink shadow-sm transition hover:border-ink/30 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${leaving ? "pointer-events-none opacity-60" : ""}`}
          >
            <GoogleG /> Continue with Google
          </a>
          <div className="flex items-center gap-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-line" /> or {mode === "login" ? "log in" : "sign up"} with email <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      {mode === "signup" && (
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <Input id="name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
      )}
      <Field label="Email" htmlFor="email" error={errors.email}>
        <Input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      </Field>
      {mode === "login" && (
        <div className="-mb-2 flex justify-end">
          <Link
            href="/forgot-password"
            onClick={() => {
              try {
                if (form.email.includes("@")) sessionStorage.setItem("kx-forgot-email", form.email);
              } catch {}
            }}
            className="text-sm font-semibold text-brand hover:underline">Forgot password?</Link>
        </div>
      )}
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
      {mode === "signup" && (
        <p className="text-center text-xs text-muted">
          By continuing you agree to our <Link href="/terms" className="font-semibold underline">Terms</Link> and <Link href="/privacy" className="font-semibold underline">Privacy Policy</Link>.
        </p>
      )}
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
