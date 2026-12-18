"use client";
import { createContext, useCallback, useContext, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

type Toast = { id: number; tone: "success" | "error" | "info"; message: string; action?: { label: string; href?: string; onClick?: () => void } };
type Ctx = { push: (t: Omit<Toast, "id">) => void };
const ToastCtx = createContext<Ctx>({ push: () => undefined });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), t.tone === "error" ? 7000 : 4000);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl bg-night px-4 py-3 text-sm text-white shadow-2xl">
            {t.tone === "success" ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-mint" /> : t.tone === "error" ? <AlertTriangle className="mt-0.5 size-5 shrink-0 text-coral" /> : <Info className="mt-0.5 size-5 shrink-0 text-sun" />}
            <div className="flex-1">
              <p>{t.message}</p>
              {t.action?.href && (
                <Link href={t.action.href} className="mt-1 inline-block font-bold text-sun underline underline-offset-2">
                  {t.action.label}
                </Link>
              )}
            </div>
            {t.action?.onClick && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick?.();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
                className="shrink-0 rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold text-sun hover:bg-white/25"
              >
                {t.action.label}
              </button>
            )}
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="text-white/60 hover:text-white">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const { push } = useContext(ToastCtx);
  return {
    success: (message: string) => push({ tone: "success", message }),
    info: (message: string) => push({ tone: "info", message }),
    /** A message with an Undo button (used instead of asking "are you sure?" first). */
    undo: (message: string, onUndo: () => void) => push({ tone: "success", message, action: { label: "Undo", onClick: onUndo } }),
    /** Shows server errors; plan-limit errors (402) get an upgrade link. */
    error: (e: unknown) => {
      const err = e as { message?: string; status?: number };
      push({ tone: "error", message: err?.message ?? "Something went wrong", action: err?.status === 402 ? { label: "See plans →", href: "/pricing" } : err?.status === 401 ? { label: "Log in →", href: "/login" } : undefined });
    },
  };
}
