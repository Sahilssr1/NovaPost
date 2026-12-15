"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, IndianRupee, Link2, MessageCircle, Phone, QrCode, Type } from "lucide-react";
import type { EditorCtxValue } from "./context";
type BrandKit = NonNullable<EditorCtxValue["activeKit"]>;
import type { DesignDoc, ImageElement } from "@/lib/design/types";
import { QR_KINDS, QR_KIND_INFO, QR_PLACEHOLDER, qrContrastOk, qrDataUri, qrPayload, type QrKind, type QrSpec } from "@/lib/design/qr";
import { cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";
import { imageEl } from "./ops";
import { ColorInput, Section } from "./controls";

const ICON: Record<QrKind, typeof QrCode> = { upi: IndianRupee, whatsapp: MessageCircle, link: Link2, phone: Phone, text: Type };

type FieldDef = { key: string; label: string; placeholder: string; inputMode?: "text" | "tel" | "url" | "decimal"; optional?: boolean };
const FIELDS: Record<QrKind, FieldDef[]> = {
  upi: [
    { key: "upi", label: "UPI ID", placeholder: "yourshop@okaxis" },
    { key: "name", label: "Name shown when paying", placeholder: "Sharma Sweets", optional: true },
    { key: "amount", label: "Fixed amount (₹)", placeholder: "Leave empty to let customers type", inputMode: "decimal", optional: true },
    { key: "note", label: "Note", placeholder: "Diwali order", optional: true },
  ],
  whatsapp: [
    { key: "phone", label: "WhatsApp number", placeholder: "98xxxxxxxx", inputMode: "tel" },
    { key: "message", label: "Ready message", placeholder: "Hi! I saw your post…", optional: true },
  ],
  link: [{ key: "url", label: "Website address", placeholder: "kalavix.in/your-shop", inputMode: "url" }],
  phone: [{ key: "phone", label: "Phone number", placeholder: "98xxxxxxxx", inputMode: "tel" }],
  text: [{ key: "text", label: "Text", placeholder: "Anything you like" }],
};

/** Prefill from the active brand kit where possible. */
function defaults(kind: QrKind, kit: BrandKit | null): Record<string, string> {
  if (!kit) return {};
  if (kind === "upi") return { name: kit.businessName ?? "" };
  if (kind === "whatsapp") return { phone: kit.whatsapp || kit.phone || "" };
  if (kind === "phone") return { phone: kit.phone || kit.whatsapp || "" };
  if (kind === "link") return { url: kit.website ?? "" };
  return {};
}

/** "Add a QR code" block in the Elements panel. */
export function AddQrBlock({ doc }: { doc: DesignDoc }) {
  const { activeKit } = useEditorCtx();
  const toast = useToast();
  const add = async (kind: QrKind) => {
    const spec: QrSpec = { kind, fields: defaults(kind, activeKit), fg: "#101828", bg: "#FFFFFF" };
    const p = qrPayload(spec);
    const sample = "data" in p ? p.data : QR_PLACEHOLDER;
    try {
      const src = await qrDataUri(sample, spec.fg, spec.bg);
      const size = Math.round(Math.min(doc.width, doc.height) * 0.28);
      const el = imageEl(doc, src, { width: 1, height: 1 }, { name: `QR · ${QR_KIND_INFO[kind].label}`, qr: spec } as Partial<ImageElement>);
      Object.assign(el, { width: size, height: size, x: (doc.width - size) / 2, y: (doc.height - size) / 2 });
      const st = useEditor.getState();
      st.addElements([el]);
      st.select([el.id]);
      if (!("data" in p)) toast.info(`Now fill in the ${QR_KIND_INFO[kind].label} details on the right.`);
    } catch (e) {
      toast.error(e);
    }
  };
  return (
    <div>
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">QR code</h3>
      <div className="grid grid-cols-2 gap-2">
        {QR_KINDS.map((k) => {
          const I = ICON[k];
          return (
            <button key={k} type="button" onClick={() => add(k)} className={cn("flex items-center gap-2 rounded-xl bg-paper px-2.5 py-2.5 text-left text-[12px] font-semibold ring-1 ring-line hover:ring-brand", k === "upi" && "col-span-2")}>
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><I className="size-4" /></span>
              <span className="min-w-0">
                {QR_KIND_INFO[k].label}
                {k === "upi" && <span className="block text-[10px] font-normal text-muted">Scan to pay in GPay, PhonePe, Paytm</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Right-hand settings for a selected QR code. */
export function QrProps({ el }: { el: ImageElement & { qr: QrSpec } }) {
  const spec = el.qr;
  const [fields, setFields] = useState<Record<string, string>>(spec.fields);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  useEffect(() => setFields(spec.fields), [el.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = async (next: QrSpec, commit: boolean) => {
    const p = qrPayload(next);
    const st = useEditor.getState();
    if (!("data" in p)) {
      setError(p.error);
      if (!commit) return;
      // keep the details, and make the code say it isn't set up yet
      const mine = ++seq.current;
      const src = await qrDataUri(QR_PLACEHOLDER, next.fg, next.bg);
      if (mine === seq.current) st.updateElements([el.id], { qr: next, src } as never);
      return;
    }
    setError(null);
    const mine = ++seq.current;
    const src = await qrDataUri(p.data, next.fg, next.bg);
    if (mine !== seq.current) return; // a newer edit won
    useEditor.getState().updateElements([el.id], { qr: next, src } as never);
  };

  // regenerate shortly after typing stops
  useEffect(() => {
    if (JSON.stringify(fields) === JSON.stringify(spec.fields)) {
      setError((() => { const p = qrPayload(spec); return "data" in p ? null : p.error; })());
      return;
    }
    const t = setTimeout(() => apply({ ...spec, fields }, true), 350);
    return () => clearTimeout(t);
  }, [fields]); // eslint-disable-line react-hooks/exhaustive-deps

  const setKind = (kind: QrKind) => {
    const f = { ...defaults(kind, null), ...pickCommon(fields, kind) };
    setFields(f);
    apply({ ...spec, kind, fields: f }, true);
  };
  const lowContrast = !qrContrastOk(spec.fg, spec.bg);

  return (
    <Section title="QR code">
      <div className="space-y-3">
        <select
          value={spec.kind}
          onChange={(e) => setKind(e.target.value as QrKind)}
          className="w-full rounded-lg bg-paper px-2.5 py-2 text-sm font-semibold ring-1 ring-line"
          aria-label="QR type"
        >
          {QR_KINDS.map((k) => <option key={k} value={k}>{QR_KIND_INFO[k].label}</option>)}
        </select>
        <p className="text-xs text-muted">{QR_KIND_INFO[spec.kind].hint}</p>
        {FIELDS[spec.kind].map((f) => (
          <label key={f.key} className="block space-y-1">
            <span className="text-xs font-semibold">{f.label}{f.optional && <span className="font-normal text-muted"> (optional)</span>}</span>
            {f.key === "message" || f.key === "text" ? (
              <textarea rows={2} value={fields[f.key] ?? ""} placeholder={f.placeholder} maxLength={300} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} className="w-full resize-none rounded-lg bg-paper px-2.5 py-2 text-sm ring-1 ring-line focus:outline-none focus:ring-brand" />
            ) : (
              <input value={fields[f.key] ?? ""} placeholder={f.placeholder} inputMode={f.inputMode} maxLength={f.key === "url" ? 500 : 120} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} className="w-full rounded-lg bg-paper px-2.5 py-2 text-sm ring-1 ring-line focus:outline-none focus:ring-brand" />
            )}
          </label>
        ))}
        {error && <p className="flex items-start gap-1.5 rounded-lg bg-sun-soft px-2.5 py-2 text-xs font-medium text-[#7A5B00]"><AlertTriangle className="mt-px size-3.5 shrink-0" /> {error}. The code on the canvas is a placeholder until this is filled in.</p>}
        <div className="grid grid-cols-2 gap-2">
          <ColorInput label="Code" value={spec.fg} onChange={(c) => apply({ ...spec, fields, fg: c }, true)} />
          <ColorInput label="Background" value={spec.bg} onChange={(c) => apply({ ...spec, fields, bg: c }, true)} />
        </div>
        {lowContrast && <p className="text-xs font-medium text-coral">Use a dark code on a light background, or phones may not scan it.</p>}
        <p className="text-[11px] text-muted">Tip: keep it at least 2.5 cm wide when printed, and test-scan it with your phone before sharing.</p>
      </div>
    </Section>
  );
}

/** Carry phone numbers between WhatsApp and Phone when switching type. */
function pickCommon(f: Record<string, string>, kind: QrKind): Record<string, string> {
  if ((kind === "whatsapp" || kind === "phone") && f.phone) return { phone: f.phone };
  return {};
}
