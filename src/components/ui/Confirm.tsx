"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./Button";

/**
 * Our own yes/no box (instead of the browser's grey confirm()/prompt() popups).
 *   const ask = useConfirm();
 *   if (!(await ask.confirm({ title: "Delete photo?", danger: true }))) return;
 *   const reason = await ask.text({ title: "Why?", label: "Reason" }); // null when cancelled
 */
type Opts = { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type TextOpts = Opts & { label: string; placeholder?: string; required?: boolean };
type Req = (Opts & { input?: { label: string; placeholder?: string; required?: boolean } }) & { resolve: (v: string | null) => void };

const Ctx = createContext<(r: Omit<Req, "resolve">) => Promise<string | null>>(() => Promise.resolve(null));

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [req, setReq] = useState<Req | null>(null);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ask = useCallback(
    (r: Omit<Req, "resolve">) =>
      new Promise<string | null>((resolve) => {
        setValue("");
        setReq({ ...r, resolve });
      }),
    [],
  );
  useEffect(() => {
    if (req?.input) setTimeout(() => inputRef.current?.focus(), 50);
  }, [req]);
  const close = (v: string | null) => {
    req?.resolve(v);
    setReq(null);
  };
  const needsText = !!req?.input?.required && !value.trim();
  const Icon = req?.danger ? AlertTriangle : HelpCircle;

  return (
    <Ctx.Provider value={ask}>
      {children}
      <Modal open={!!req} onClose={() => close(null)} title={req?.title ?? ""} width="max-w-md">
        {req && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!needsText) close(req.input ? value.trim() : "ok");
            }}
          >
            <div className="flex gap-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${req.danger ? "bg-coral-soft text-[#C2392F]" : "bg-brand-soft text-brand"}`}>
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                {req.message && <p className="text-sm text-ink/75">{req.message}</p>}
                {req.input && (
                  <label className="mt-2 block text-sm font-semibold">
                    {req.input.label}
                    <textarea
                      ref={inputRef}
                      rows={3}
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={req.input.placeholder}
                      className="mt-1.5 w-full resize-y rounded-xl border border-line bg-white px-3 py-2 text-sm font-normal outline-none focus:border-brand"
                    />
                  </label>
                )}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => close(null)}>{req.cancelLabel ?? "Cancel"}</Button>
              <Button type="submit" disabled={needsText} className={req.danger ? "!bg-coral !text-white hover:!brightness-95" : ""}>
                {req.confirmLabel ?? "OK"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Ctx.Provider>
  );
}

export function useConfirm() {
  const ask = useContext(Ctx);
  return {
    confirm: async (o: Opts) => (await ask(o)) !== null,
    text: (o: TextOpts) => ask({ ...o, input: { label: o.label, placeholder: o.placeholder, required: o.required } }),
  };
}
