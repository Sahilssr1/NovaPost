"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { referralMessage, referralText } from "@/lib/i18n-referral";
import type { Locale } from "@/lib/i18n";

export function PassButton({ locale, credits, days, plan, enough }: { locale: Locale; credits: number; days: number; plan: string; enough: boolean }) {
  const t = referralText(locale), ask = useConfirm(), toast = useToast(), router = useRouter();
  const [busy, setBusy] = useState(false);
  const buy = async () => {
    if (!(await ask.confirm({ title: t("pass.ask", { c: credits, n: days, plan }), message: t("pass.askSub"), confirmLabel: t("pass.btn", { n: days }) }))) return;
    setBusy(true);
    try {
      await api("/api/referral/pass", { method: "POST" });
      toast.success(t("pass.done", { n: days, plan }));
      router.refresh();
    } catch (e) {
      toast.error({ message: referralMessage((e as Error).message, locale) });
    } finally {
      setBusy(false);
    }
  };
  return <Button onClick={buy} loading={busy} disabled={!enough}>{t("pass.btn", { n: days })}</Button>;
}
