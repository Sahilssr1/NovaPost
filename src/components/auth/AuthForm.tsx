"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { api, ApiError, cn } from "@/lib/client";
import { safeNext } from "@/lib/safe-next";
import { referralText } from "@/lib/i18n-referral";
import { SignupConsent } from "./SignupConsent";

const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: "Google sign-in was cancelled. Try again, or use your email below.",
  google_expired: "That sign-in link expired. Please try Continue with Google again.",
  google_failed: "We couldn't sign you in with Google. Please try again.",
  google_unverified: "Your Google email isn't verified yet. Verify it with Google, or use your email below.",
  google_busy: "Too many attempts. Please wait a few minutes and try again.",
  google_off: "Google sign-in isn't available right now. Please use your email.",
  suspended: "This account has been suspended. Contact support.",
  google_consent: "You don't have a Kalavix account yet. Read the notice, tick the box and press Continue with Google again.",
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

export function AuthForm({ mode, google = false, home = "/dashboard", locale = "en", invite }: { mode: "login" | "signup"; google?: boolean; home?: string; locale?: "en" | "hi"; invite?: { code: string; note: string } | null }) {
  const router = useRouter();
  const sp = useSearchParams();
  const asked = sp.get("next"); // only used through safeNext, so a link can't send anyone to another website
  const next = safeNext(asked, home);
  const [form, setForm] = useState({ name: "", email: "", password: "", consent: false, ref: invite?.code ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(() => GOOGLE_ERRORS[sp.get("error") ?? ""] ?? null);
  const [leaving, setLeaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  // sign-up step 2: the email we sent a code to
  const [pending, setPending] = useState<string | null>(null);

  const needConsent = mode === "signup" && !form.consent;
  const askConsent = () => {
    setErrors((x) => ({ ...x, consent: "Please tick this box to create your account." }));
    document.getElementById("consent")?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (needConsent) return askConsent();
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ verify?: boolean; email?: string }>(`/api/auth/${mode}`, { method: "POST", json: mode === "login" ? { email: form.email, password: form.password } : form });
      if (r?.verify) {
        setPending(r.email ?? form.email);
        setLoading(false);
        return;
      }
      router.push(next);
      router.refresh();
    } catch (err) {
      const e2 = err as ApiError;
      const issues = (e2.data as { issues?: { fieldErrors?: Record<string, string[]> } })?.issues?.fieldErrors;
      if (issues) setErrors(Object.fromEntries(Object.entries(issues).map(([k, v]) => [k, v[0]])));
      else if ((e2.data as { code?: string })?.code === "BAD_CODE") setErrors({ ref: e2.message });
      else setError(e2.message);
      setLoading(false);
    }
  };

  if (pending)
    return (
      <CodeStep
        email={pending}
        resend={() => api(`/api/auth/signup`, { method: "POST", json: form })}
        back={() => setPending(null)}
        done={() => window.location.assign(next)}
      />
    );

  const consentBox = mode === "signup" && (
    <SignupConsent
      locale={locale}
      checked={form.consent}
      error={errors.consent}
      onChange={(consent) => {
        setForm({ ...form, consent });
        setErrors(({ consent: _, ...rest }) => rest);
      }}
    />
  );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {mode === "signup" && invite && <p className="rounded-2xl bg-mint-soft px-4 py-3 text-sm font-semibold text-[#0F6B4F]">{invite.note}</p>}
      {/* before both ways to sign up, because it counts for both */}
      {google && consentBox}
      {google && (
        <>
          <a
            href={`/api/auth/google?${new URLSearchParams({ ...(asked && { next }), ...(mode === "signup" && form.consent && { consent: "1" }), ...(mode === "signup" && form.ref.trim() && { ref: form.ref.trim() }) })}`}
            onClick={(e) => {
              if (needConsent) {
                e.preventDefault();
                return askConsent();
              }
              setLeaving(true);
            }}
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
      {mode === "signup" && (
        <Field label={referralText(locale)("su.code")} htmlFor="ref" error={errors.ref}>
          <Input id="ref" value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} maxLength={30} autoComplete="off" spellCheck={false} className="uppercase" />
        </Field>
      )}
      {!google && consentBox}
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        {mode === "login" ? "Log in" : "Create free account"}
      </Button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>New to Kalavix? <Link href={`/signup${asked ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold text-brand">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href={`/login${asked ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold text-brand">Log in</Link></>
        )}
      </p>
    </form>
  );
}

/** Sign-up step 2: the 6-digit code we emailed. */
function CodeStep({ email, resend, back, done }: { email: string; resend: () => Promise<unknown>; back: () => void; done: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(30);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value = code) => {
    if (value.length !== 6) return setError("Enter the 6-digit code from the email.");
    setLoading(true);
    setError(null);
    try {
      await api("/api/auth/signup/verify", { method: "POST", json: { email, code: value } });
      done();
    } catch (e) {
      setError((e as ApiError).message);
      setLoading(false);
    }
  };
  const again = async () => {
    setError(null);
    setSent(false);
    try {
      await resend();
      setCode("");
      setWait(30);
      setSent(true);
    } catch (e) {
      setError((e as ApiError).message);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="space-y-4" noValidate>
      <div className="rounded-2xl bg-brand-soft p-4 text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-full bg-white text-brand shadow-sm"><MailCheck className="size-5" /></span>
        <p className="mt-3 font-display text-lg font-bold">Check your email</p>
        <p className="mt-1 text-sm text-muted">We sent a 6-digit code to</p>
        <p className="mt-0.5 truncate text-sm font-semibold" title={email}>{email}</p>
        <p className="mt-2 text-xs text-muted">Can&apos;t see it? Check your spam or promotions folder.</p>
      </div>
      <Field label="Code from the email" htmlFor="code">
        <Input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          placeholder="Enter code"
          value={code}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 6);
            setCode(v);
            if (v.length === 6) verify(v);
          }}
          className={cn("h-14 text-center font-display", code ? "text-2xl font-bold tracking-[0.4em]" : "text-base")}
        />
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
      {sent && !error && <p className="rounded-xl bg-[#E3F7EC] px-4 py-3 text-sm font-medium text-[#0F7B5C]" role="status">A new code is on its way.</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading}>Verify and create account</Button>
      <div className="flex flex-col items-center gap-2 text-sm">
        <button type="button" onClick={again} disabled={wait > 0} className="whitespace-nowrap font-semibold text-brand disabled:cursor-default disabled:text-muted">
          {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
        </button>
        <button type="button" onClick={back} className="whitespace-nowrap text-muted hover:text-ink">Use a different email</button>
      </div>
    </form>
  );
}
