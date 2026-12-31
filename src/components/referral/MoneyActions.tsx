"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark } from "lucide-react";
import { api, cn } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { rupees } from "@/lib/creator-rules";
import { referralMessage, referralText } from "@/lib/i18n-referral";
import type { Locale } from "@/lib/i18n";
import type { PartnerProgram } from "@/lib/referral/rules";
import { errorsOf } from "./ApplyForm";

/** Withdraw button and payout details of a partner. The server works out the amount and checks everything again. */
export function MoneyActions({ program, availablePaise, minPaise, open, busyWithdrawal, hint, locale }: { program: PartnerProgram; availablePaise: number; minPaise: number; open: boolean; busyWithdrawal: boolean; hint: string | null; locale: Locale }) {
  const t = referralText(locale), ask = useConfirm(), toast = useToast(), router = useRouter();
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const why = !open ? t("wd.closed") : busyWithdrawal ? t("wd.open") : availablePaise < minPaise ? t("wd.min", { min: rupees(minPaise) }) : !hint ? t("wd.details") : null;
  const withdraw = async () => {
    if (!hint) return setEdit(true);
    const amount = rupees(availablePaise);
    if (!(await ask.confirm({ title: t("wd.ask", { a: amount }), message: t("wd.askSub", { to: hint }), confirmLabel: t("wd.btn", { a: amount }) }))) return;
    setBusy(true);
    try {
      await api("/api/referral/withdraw", { method: "POST", json: { program } });
      toast.success(t("wd.done"));
    } catch (e) {
      toast.error({ message: referralMessage((e as Error).message, locale) });
    } finally {
      setBusy(false);
      router.refresh();
    }
  };
  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <Button className="w-full" loading={busy} disabled={!open || busyWithdrawal || availablePaise < minPaise} onClick={withdraw}>{t("wd.btn", { a: rupees(Math.max(0, availablePaise)) })}</Button>
        {why && <p className="mt-2 text-center text-xs text-muted">{why}</p>}
      </div>
      <div className="mt-auto flex items-center gap-3 rounded-2xl bg-paper p-3">
        <Landmark className="size-5 shrink-0 text-muted" />
        <div className="min-w-0 flex-1"><p className="text-xs text-muted">{t("po.title")}</p><p className="truncate text-sm font-semibold">{hint ?? t("po.none")}</p></div>
        <button type="button" onClick={() => setEdit(true)} className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-brand hover:bg-brand-soft">{t(hint ? "po.change" : "po.add")}</button>
      </div>
      <Modal open={edit} onClose={() => setEdit(false)} title={t("po.title")}><PayoutForm program={program} locale={locale} change={!!hint} done={() => { setEdit(false); router.refresh(); }} /></Modal>
    </div>
  );
}

function PayoutForm({ program, locale, change, done }: { program: PartnerProgram; locale: Locale; change: boolean; done: () => void }) {
  const t = referralText(locale), toast = useToast();
  const [method, setMethod] = useState<"UPI" | "BANK">("UPI");
  const [f, setF] = useState({ name: "", upiId: "", account: "", ifsc: "", pan: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof f, hint?: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={t(`po.${k}`)} htmlFor={`po-${k}`} hint={hint} error={errors[k]}><Input id={`po-${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} autoComplete="off" spellCheck={false} {...props} /></Field>
  );
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api("/api/referral/payout", { method: "PUT", json: { program, method, ...f } });
      toast.success(t("po.saved"));
      done();
    } catch (err) {
      const fields = errorsOf(err, locale);
      // the message sits inside the window: a toast would be hidden behind it
      setErrors(Object.keys(fields).length ? fields : { form: referralMessage((err as Error).message, locale) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} noValidate className="space-y-4">
      {change && <p className="rounded-xl bg-paper p-3 text-sm text-muted">{t("po.again")}</p>}
      <div role="radiogroup" aria-label={t("po.title")} className="grid grid-cols-2 gap-2">
        {(["UPI", "BANK"] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)} className={cn("rounded-xl border px-3 py-2.5 text-sm font-semibold", method === m ? "border-brand bg-brand-soft text-brand-deep" : "border-line text-muted")}>{t(m === "UPI" ? "po.upi" : "po.bank")}</button>)}
      </div>
      {field("name", undefined, { maxLength: 80 })}
      {method === "UPI" ? field("upiId", undefined, { maxLength: 120, placeholder: "name@okaxis" }) : <div className="grid gap-4 sm:grid-cols-2">{field("account", undefined, { inputMode: "numeric", maxLength: 18 })}{field("ifsc", undefined, { maxLength: 11, className: "uppercase" })}</div>}
      {field("pan", t("po.panHint"), { maxLength: 10, className: "uppercase" })}
      {errors.form && <p role="alert" className="rounded-xl bg-coral-soft p-3 text-sm font-semibold text-[#C2392F]">{errors.form}</p>}
      <Button type="submit" loading={busy} className="w-full">{t("po.save")}</Button>
    </form>
  );
}
