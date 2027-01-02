"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Input } from "@/components/ui/Field";

type Config = { signupBonus: number; standard: number; hd: number; premium: number; exclusive: number; corporate: number; transparent: number; video: number; removeBg: number; freeRedownloadHours: number };

const ROWS: { key: keyof Config; label: string; hint: string }[] = [
  { key: "signupBonus", label: "Welcome bonus", hint: "Credits every new account gets once" },
  { key: "standard", label: "Standard download", hint: "PNG, JPG or PDF at normal size" },
  { key: "hd", label: "HD download", hint: "2× size or bigger" },
  { key: "premium", label: "Premium template", hint: "Free for plans that include Premium" },
  { key: "exclusive", label: "Exclusive template", hint: "Free for plans that include Exclusive" },
  { key: "corporate", label: "Corporate template", hint: "Free for plans that include Corporate" },
  { key: "transparent", label: "Transparent PNG", hint: "PNG without background" },
  { key: "video", label: "Video download", hint: "Animated WebM" },
  { key: "removeBg", label: "Remove a background", hint: "For each photo in the editor, taken only when it works" },
  { key: "freeRedownloadHours", label: "Free re-download window (hours)", hint: "Same unchanged design, format and size again is free. 0 = off" },
];

export function CreditsForm({ initial }: { initial: Config }) {
  const toast = useToast();
  const [cfg, setCfg] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = ROWS.some((r) => cfg[r.key] !== saved[r.key]);

  async function save() {
    setBusy(true);
    try {
      const r = await api<{ config: Config }>("/api/admin/credits", { method: "PATCH", json: cfg });
      setCfg(r.config);
      setSaved(r.config);
      toast.success("Credit prices saved");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <ul className="divide-y divide-line">
        {ROWS.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-4 py-2.5">
            <label htmlFor={`cr-${r.key}`} className="min-w-0">
              <span className="block text-sm font-semibold">{r.label}</span>
              <span className="block text-xs text-muted">{r.hint}</span>
            </label>
            <Input id={`cr-${r.key}`} type="number" min={0} value={cfg[r.key]} onChange={(e) => setCfg({ ...cfg, [r.key]: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className="!h-9 !w-20 text-right tabular-nums" />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">When several prices apply to one download, only the highest counts. Monthly credits for each plan are set under Plans.</p>
      <button onClick={save} disabled={!dirty || busy} className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-40">
        {busy ? "Saving…" : "Save prices"}
      </button>
    </div>
  );
}
