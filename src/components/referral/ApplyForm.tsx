"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { STATES } from "@/lib/billing";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { referralMessage, referralText } from "@/lib/i18n-referral";
import type { Locale } from "@/lib/i18n";
import type { PartnerProgram } from "@/lib/referral/rules";

export type Draft = { displayName: string; promoUrl: string; about: string; phone: string; state: string; district: string };

export function errorsOf(err: unknown, locale: Locale): Record<string, string> {
  const f = err instanceof ApiError ? (err.data as { issues?: { fieldErrors?: Record<string, string[]> } })?.issues?.fieldErrors : undefined;
  return f ? Object.fromEntries(Object.entries(f).map(([k, v]) => [k, referralMessage(v[0], locale)])) : {};
}

export function ApplyForm({ program, draft, locale }: { program: PartnerProgram; draft: Draft; locale: Locale }) {
  const t = referralText(locale), router = useRouter(), toast = useToast();
  const [f, setF] = useState({ ...draft, agree: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const amb = program === "AMBASSADOR";
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await api("/api/referral/partner", { method: "POST", json: { program, ...f } });
      toast.success(t("ap.sent"));
      router.refresh();
    } catch (err) {
      setErrors(errorsOf(err, locale));
      toast.error({ message: referralMessage((err as Error).message, locale) });
    } finally {
      setBusy(false);
    }
  };
  const [before, terms, after] = t("ap.agree").split(/[[\]]/);
  return (
    <form onSubmit={send} noValidate className="space-y-4">
      <Field label={t("ap.name")} htmlFor="ap-name" error={errors.displayName}><Input id="ap-name" value={f.displayName} onChange={set("displayName")} maxLength={60} /></Field>
      {amb && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("ap.state")} htmlFor="ap-state" error={errors.state}><Select id="ap-state" value={f.state} onChange={set("state")}><option value="">{t("ap.choose")}</option>{STATES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select></Field>
            <Field label={t("ap.district")} htmlFor="ap-district" error={errors.district}><Input id="ap-district" value={f.district} onChange={set("district")} maxLength={60} /></Field>
          </div>
          <Field label={t("ap.phone")} htmlFor="ap-phone" hint={t("ap.phoneHint")} error={errors.phone}><Input id="ap-phone" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} maxLength={16} /></Field>
        </>
      )}
      <Field label={t("ap.url")} htmlFor="ap-url" error={errors.promoUrl}><Input id="ap-url" type="url" placeholder="https://" value={f.promoUrl} onChange={set("promoUrl")} maxLength={300} /></Field>
      <Field label={t("ap.about")} htmlFor="ap-about" error={errors.about}><Textarea id="ap-about" rows={4} value={f.about} onChange={set("about")} maxLength={600} /></Field>
      <div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} className="mt-0.5 size-5 shrink-0 accent-brand" />
          <span>{before}<a href="/terms#referral" target="_blank" className="font-semibold text-brand hover:underline">{terms}</a>{after}</span>
        </label>
        {errors.agree && <p className="mt-1 text-sm text-red-600">{errors.agree}</p>}
      </div>
      <Button type="submit" loading={busy}>{t("ap.send")}</Button>
    </form>
  );
}
