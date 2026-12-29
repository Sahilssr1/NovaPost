"use client";
import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Rich } from "@/components/ui/Rich";
import { accountText, dbText } from "@/lib/i18n-account";
import type { Locale } from "@/lib/i18n";

/** Settings → Delete my account. The user types DELETE; then everything they made is removed and they're logged out. */
export function DeleteAccount({ staff, counts, locale }: { staff: boolean; counts: { designs: number; uploads: number; credits: number }; locale: Locale }) {
  const t = accountText(locale);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = text.trim().toUpperCase() === "DELETE";

  const remove = async () => {
    setBusy(true);
    try {
      await api("/api/account", { method: "DELETE", json: { confirm: text } });
      window.location.href = "/?deleted=1";
    } catch (e) {
      toast.error({ message: dbText((e as Error).message, locale) });
      setBusy(false);
    }
  };

  return (
    <section className="mb-24 mt-6 rounded-3xl border border-red-200 bg-white p-5 sm:p-6" aria-labelledby="delete-account">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600"><Trash2 className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="delete-account" className="font-display text-lg font-bold">{t("del.title")}</h2>
          <p className="mt-0.5 text-sm text-muted">{t("del.sub")}</p>
          {staff ? (
            <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm">{t("del.staff")}</p>
          ) : !open ? (
            <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              {t("del.open")}
            </button>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex gap-2 rounded-2xl bg-red-50 p-3 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <ul className="space-y-1">
                  <li>{t("del.items", { designs: t(counts.designs === 1 ? "del.design" : "del.designs", { n: counts.designs }), uploads: t(counts.uploads === 1 ? "del.upload" : "del.uploads", { n: counts.uploads }) })}</li>
                  {counts.credits > 0 && <li>{t("del.credits", { n: counts.credits.toLocaleString("en-IN") })}</li>}
                  <li>{t("del.welcome")}</li>
                  <li>{t("del.records")}</li>
                </ul>
              </div>
              <label className="block text-sm font-medium">
                <Rich text={t("del.type")} />
                <Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="characters" aria-label={t("del.typeLabel")} className="mt-1.5 max-w-xs" />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={remove} disabled={!ready} loading={busy} className="!bg-red-600 hover:!bg-red-700">{t("del.forever")}</Button>
                <button type="button" onClick={() => { setOpen(false); setText(""); }} className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:text-ink">{t("cancel")}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
