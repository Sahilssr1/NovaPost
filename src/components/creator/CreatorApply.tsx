"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, PauseCircle, XCircle } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { rupees, type CreatorConfig } from "@/lib/creator-rules";
import { TIERS, TIER_INFO } from "@/lib/tiers";

type State = { status: "PENDING" | "REJECTED" | "SUSPENDED"; note: string | null; displayName: string; upiId: string; portfolioUrl: string; bio: string } | null;

/** Turns a 422 response into { field: first message }. */
export function fieldErrors(err: unknown): Record<string, string> {
  const fields = err instanceof ApiError ? (err.data as { issues?: { fieldErrors?: Record<string, string[]> } })?.issues?.fieldErrors : undefined;
  return fields ? Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]])) : {};
}

/** Apply to become a creator, or see where the application stands. */
export function CreatorApply({ config, state, defaultName }: { config: CreatorConfig; state: State; defaultName: string }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ displayName: state?.displayName ?? defaultName, bio: state?.bio ?? "", portfolioUrl: state?.portfolioUrl ?? "", upiId: state?.upiId ?? "", pan: "", agree: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: k === "agree" ? (e.target as HTMLInputElement).checked : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await api("/api/creator", { method: "POST", json: f });
      toast.success("Application sent. We'll email you when it's reviewed.");
      router.refresh();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  if (state?.status === "PENDING" || state?.status === "SUSPENDED") {
    const pending = state.status === "PENDING";
    const Icon = pending ? Clock : PauseCircle;
    return (
      <section className="mx-auto max-w-xl rounded-card border border-line bg-white p-6 text-center sm:p-8">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-sun-soft text-[#7A5B00]"><Icon className="size-6" /></span>
        <h1 className="mt-4 font-display text-2xl font-extrabold">{pending ? "Your application is being reviewed" : "Your creator account is paused"}</h1>
        <p className="mt-2 text-muted">
          {pending ? "This usually takes 2–3 working days. We'll email you as soon as it's decided." : state.note ? `Reason: ${state.note}` : "Please contact support for details."}
        </p>
      </section>
    );
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
      <form onSubmit={submit} className="rounded-card border border-line bg-white p-5 sm:p-7" noValidate>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Become a Kalavix creator</h1>
        <p className="mt-2 max-w-prose text-muted">Design templates in the Kalavix editor and earn every time a paying customer downloads one.</p>

        {state?.status === "REJECTED" && (
          <div className="mt-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <XCircle className="mt-0.5 size-5 shrink-0" />
            <p><b>Your last application wasn't approved.</b> {state.note ? `Reason: ${state.note}` : ""} You can fix this and apply again.</p>
          </div>
        )}

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field label="Creator name" hint="Shown on your templates" error={errors.displayName} htmlFor="c-name">
            <Input id="c-name" value={f.displayName} onChange={set("displayName")} maxLength={60} autoComplete="nickname" required />
          </Field>
          <Field label="Portfolio link (optional)" hint="Instagram, Behance or your website" error={errors.portfolioUrl} htmlFor="c-link">
            <Input id="c-link" type="url" inputMode="url" value={f.portfolioUrl} onChange={set("portfolioUrl")} placeholder="https://" maxLength={300} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="About you (optional)" error={errors.bio} htmlFor="c-bio">
              <Textarea id="c-bio" rows={3} value={f.bio} onChange={set("bio")} maxLength={300} placeholder="What kind of designs do you make?" />
            </Field>
          </div>
          <Field label="UPI ID for payouts" hint="Your earnings are sent here" error={errors.upiId} htmlFor="c-upi">
            <Input id="c-upi" value={f.upiId} onChange={set("upiId")} placeholder="yourname@okaxis" autoCapitalize="none" spellCheck={false} maxLength={120} required />
          </Field>
          <Field label="PAN" hint="Needed for tax on payouts. Only Kalavix admins can see it." error={errors.pan} htmlFor="c-pan">
            <Input id="c-pan" value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" maxLength={10} autoCapitalize="characters" spellCheck={false} autoComplete="off" required />
          </Field>
        </div>

        <label className="mt-6 flex items-start gap-3 rounded-xl bg-paper p-4 text-sm">
          <input type="checkbox" checked={f.agree} onChange={set("agree")} className="mt-0.5 size-4 shrink-0 accent-brand" />
          <span>
            I'll only submit designs I made myself, using images and fonts I'm allowed to use. Kalavix may show, sell and edit my templates, and may remove any template.
            Earnings are held for {config.holdDays} days and paid by UPI once they reach {rupees(config.minPayoutPaise)}.
          </span>
        </label>
        {errors.agree && <p className="mt-2 text-sm text-red-600">{errors.agree}</p>}

        <Button type="submit" loading={busy} className="mt-6 w-full sm:w-auto" disabled={!config.enabled}>
          {config.enabled ? "Send application" : "Applications are closed"}
        </Button>
      </form>

      <aside className="rounded-card border border-line bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold">What you earn</h2>
        <p className="mt-1 text-sm text-muted">Per download by a paying customer. Our team sets each template's tier when it goes live.</p>
        <ul className="mt-4 divide-y divide-line">
          {TIERS.map((t) => (
            <li key={t} className="flex items-center justify-between py-2.5 text-sm">
              <span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ring-1 ring-line ${TIER_INFO[t].dot}`} />{TIER_INFO[t].label}</span>
              <b className="tabular-nums">{rupees(config.royaltyPaise[t])}</b>
            </li>
          ))}
        </ul>
        <h2 className="mt-6 font-display text-lg font-bold">How it works</h2>
        <ol className="mt-3 space-y-2 text-sm text-muted [counter-reset:s]">
          {["Apply here. We review applications in 2–3 working days.", "Make a design from a blank page in the editor and submit it from this page.", "We check it and publish it with a tier.", "Earn on every paid download. Payouts go out monthly by UPI."].map((s, i) => (
            <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-deep">{i + 1}</span>{s}</li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
