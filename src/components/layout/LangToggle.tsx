"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function LangToggle({ locale }: { locale: "en" | "hi" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: "en" | "hi") =>
    start(async () => {
      await fetch("/api/locale", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale: l }) });
      router.refresh();
    });
  return (
    <div className={`flex rounded-full border border-line bg-white p-0.5 text-xs font-bold ${pending ? "opacity-60" : ""}`} role="group" aria-label="Language">
      {(["en", "hi"] as const).map((l) => (
        <button key={l} onClick={() => set(l)} aria-pressed={locale === l} className={`min-h-8 min-w-9 rounded-full px-2.5 transition-colors ${locale === l ? "bg-ink text-white" : "text-muted hover:text-ink"}`}>
          {l === "en" ? "EN" : "हिं"}
        </button>
      ))}
    </div>
  );
}
