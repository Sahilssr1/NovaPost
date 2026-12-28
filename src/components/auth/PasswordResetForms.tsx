"use client";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { api, cn } from "@/lib/client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  // email typed on the login page (kept out of the URL)
  useEffect(() => {
    try {
      const e = sessionStorage.getItem("kx-forgot-email");
      if (e) setEmail(e);
      sessionStorage.removeItem("kx-forgot-email");
    } catch {}
  }, []);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/forgot", { method: "POST", json: { email } });
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-5 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-mint-soft text-[#0F6B4F]"><MailCheck className="size-8" /></span>
        <div>
          <p className="font-display text-xl font-bold">Check your email</p>
          <p className="mt-1 text-sm text-muted">
            If <strong className="text-ink">{email}</strong> has a Kalavix account, we&apos;ve sent a link to reset the password. It expires in 30 minutes.
          </p>
        </div>
        <p className="rounded-xl bg-paper px-4 py-3 text-left text-xs text-muted">
          Didn&apos;t get it? Check your Spam or Promotions folder, and make sure the email is the one you signed up with. Signed up with Google? You can also just use <strong>Continue with Google</strong> on the login page.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" onClick={() => setSent(false)}>Try another email</Button>
          <Link href="/login" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-brand hover:bg-brand-soft"><ArrowLeft className="size-4" /> Back to log in</Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email" htmlFor="email">
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!email.includes("@")}>Send reset link</Button>
      <p className="text-center text-sm text-muted">
        Remembered it? <Link href="/login" className="font-bold text-brand">Log in</Link>
      </p>
    </form>
  );
}

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return pw.length < 8 ? 0 : Math.max(1, s);
}
const LABELS = ["Too short", "Weak", "Okay", "Good", "Strong"];
const BARS = ["bg-line", "bg-coral", "bg-sun", "bg-[#12B76A]", "bg-[#12B76A]"];

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const score = strength(pw);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (pw !== confirm) return setError("The two passwords don't match.");
    setLoading(true);
    try {
      await api("/api/auth/reset", { method: "POST", json: { token, password: pw } });
      toast.success("Password updated. You're logged in.");
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      if (/expired|already used/i.test(msg)) setExpired(true);
      setLoading(false);
    }
  };

  if (expired) {
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>
        <Link href="/forgot-password" className="inline-flex rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-deep">Send me a new link</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="New password" htmlFor="pw" hint="At least 8 characters with a letter and a number.">
        <div className="relative">
          <Input id="pw" type={show ? "text" : "password"} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} maxLength={128} required autoFocus className="pr-11" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      {pw && (
        <div aria-live="polite">
          <div className="flex gap-1">{[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= score ? BARS[score] : "bg-line")} />)}</div>
          <p className="mt-1 text-xs text-muted">Strength: <span className="font-semibold text-ink">{LABELS[score]}</span></p>
        </div>
      )}
      <Field label="Confirm new password" htmlFor="pw2">
        <Input id="pw2" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} maxLength={128} required />
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading}>Save new password</Button>
      <p className="flex items-start gap-2 rounded-xl bg-paper px-3.5 py-3 text-xs text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" /> For your safety, you&apos;ll be signed out on your other devices.
      </p>
    </form>
  );
}
