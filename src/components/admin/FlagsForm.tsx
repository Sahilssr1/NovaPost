"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Toggle } from "@/components/ui/Field";

type Flags = { aiPoster: boolean; aiCaptions: boolean; aiText: boolean; aiBackgroundRemoval: boolean; signupsOpen: boolean };

const ITEMS: { key: keyof Flags; label: string; hint: string; ai?: boolean }[] = [
  { key: "signupsOpen", label: "New sign-ups", hint: "Turn off to stop new accounts being created. Existing users can still log in." },
  { key: "aiText", label: "AI writer", hint: "Rewrite or translate text in the editor.", ai: true },
  { key: "aiCaptions", label: "AI captions", hint: "Social media captions and hashtags.", ai: true },
  { key: "aiPoster", label: "AI poster", hint: "Make a full design from a short description.", ai: true },
  { key: "aiBackgroundRemoval", label: "Background remover", hint: "The Remove BG button in the editor. Runs on our own server, no outside service." },
];

export function FlagsForm({ initial, aiReady }: { initial: Flags; aiReady: boolean }) {
  const toast = useToast();
  const [flags, setFlags] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  async function change(key: keyof Flags, value: boolean) {
    setBusy(key);
    const before = flags;
    setFlags({ ...flags, [key]: value });
    try {
      const r = await api<{ flags: Flags }>("/api/admin/settings", { method: "PATCH", json: { [key]: value } });
      setFlags(r.flags);
      toast.success(`${ITEMS.find((i) => i.key === key)?.label} ${value ? "on" : "off"}`);
    } catch (e) {
      setFlags(before);
      toast.error(e);
    } finally {
      setBusy(null);
    }
  }
  return (
    <ul className="divide-y divide-line">
      {ITEMS.map((it) => (
        <li key={it.key} className="flex items-start justify-between gap-4 py-3.5">
          <div>
            <p className="text-sm font-semibold">{it.label}</p>
            <p className="text-xs text-muted">
              {it.hint}
              {it.ai && !aiReady && " Has no effect until an AI key is added."}
            </p>
          </div>
          <Toggle checked={flags[it.key]} disabled={busy === it.key} onChange={(v) => change(it.key, v)} label={<span className="sr-only">{it.label}</span>} />
        </li>
      ))}
    </ul>
  );
}
