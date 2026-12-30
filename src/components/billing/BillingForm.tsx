"use client";
import { useState } from "react";
import { STATES, stateName, type Billing } from "@/lib/billing";
import { accountText, dbText } from "@/lib/i18n-account";
import type { Locale } from "@/lib/i18n";
import { api, type ApiError } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

/** The state (needed) and, for businesses, company + GSTIN for the invoice. */
export function BillingForm({ initial, locale, submit, onSaved }: { initial: Billing | null; locale: Locale; submit: string; onSaved: (b: Billing) => void }) {
  const t = accountText(locale);
  const toast = useToast();
  const [b, setB] = useState<Billing>(initial ?? { state: "", company: "", gstin: "", address: "", pin: "" });
  const [business, setBusiness] = useState(!!(initial?.gstin || initial?.company || initial?.address));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Billing, v: string) => setB((x) => {
    const next = { ...x, [k]: v };
    // a GSTIN starts with the code of its state
    if (k === "gstin" && stateName(v.slice(0, 2))) next.state = v.slice(0, 2);
    return next;
  });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const r = await api<{ billing: Billing }>("/api/billing", { method: "PUT", json: business ? b : { state: b.state } });
      onSaved(r.billing);
    } catch (err) {
      const fields = ((err as ApiError).data as { issues?: { fieldErrors?: Record<string, string[]> } })?.issues?.fieldErrors;
      if (fields && Object.keys(fields).length) setErrors(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, dbText(v[0], locale)])));
      else toast.error(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <Field label={t("bill.state")} htmlFor="bill-state" error={errors.state}>
        <Select id="bill-state" required value={b.state} onChange={(e) => set("state", e.target.value)}>
          <option value="" disabled>{t("bill.choose")}</option>
          {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </Select>
      </Field>
      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[15px] font-medium">
        <input type="checkbox" checked={business} onChange={(e) => setBusiness(e.target.checked)} className="size-4 accent-brand" /> {t("bill.business")}
      </label>
      {business && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("bill.gstin")} htmlFor="bill-gstin" error={errors.gstin}><Input id="bill-gstin" value={b.gstin} onChange={(e) => set("gstin", e.target.value.toUpperCase().replace(/\s/g, ""))} maxLength={15} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" /></Field>
          <Field label={t("bill.company")} htmlFor="bill-company" error={errors.company}><Input id="bill-company" value={b.company} onChange={(e) => set("company", e.target.value)} maxLength={100} autoComplete="organization" /></Field>
          <Field label={t("bill.address")} htmlFor="bill-address" error={errors.address}><Input id="bill-address" value={b.address} onChange={(e) => set("address", e.target.value)} maxLength={160} autoComplete="street-address" /></Field>
          <Field label={t("bill.pin")} htmlFor="bill-pin" error={errors.pin}><Input id="bill-pin" value={b.pin} onChange={(e) => set("pin", e.target.value.replace(/\D/g, ""))} maxLength={6} inputMode="numeric" autoComplete="postal-code" /></Field>
        </div>
      )}
      <Button type="submit" loading={busy} className="w-full">{submit}</Button>
    </form>
  );
}

/** Subscription page: change what the next invoices say. */
export function BillingCard({ initial, locale }: { initial: Billing | null; locale: Locale }) {
  const t = accountText(locale);
  const toast = useToast();
  return (
    <section className="max-w-2xl rounded-3xl border border-line bg-white p-6">
      <h2 className="font-display text-lg font-bold">{t("bill.title")}</h2>
      <p className="mb-4 text-sm text-muted">{t("bill.cardSub")}</p>
      <BillingForm initial={initial} locale={locale} submit={t("bill.save")} onSaved={() => toast.success(t("bill.saved"))} />
    </section>
  );
}
