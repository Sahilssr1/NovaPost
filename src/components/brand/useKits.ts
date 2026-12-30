"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { toKit, type BrandAssets, type Kit } from "@/lib/brand";

export type SaveState = "idle" | "saving" | "saved" | "check" | "offline";
type Patch = Partial<Omit<Kit, "id" | "isDefault">>;
type Failure = { status?: number; data?: { issues?: { fieldErrors?: Record<string, string[]> } } };

/**
 * The brand kits on the Brand page. Every change is saved by itself a moment later, and only what changed is
 * sent, so one wrong field (a phone number, say) never stops the rest from being saved.
 */
export function useKits(initial: Kit[], onError: (e: unknown) => void) {
  const [kits, setKits] = useState(initial);
  const [state, setState] = useState<SaveState>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const now = useRef(initial);
  const waiting = useRef(new Map<string, Patch>());
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wrong = useRef<Record<string, string>>({});
  const report = useRef(onError);
  useEffect(() => {
    report.current = onError;
  });

  const put = useCallback((next: Kit[]) => {
    now.current = next;
    setKits(next);
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current) return;
    busy.current = true;
    let offline = false;
    while (waiting.current.size && !offline) {
      const [id, patch] = [...waiting.current][0];
      waiting.current.delete(id);
      const again = (rest: Patch) => waiting.current.set(id, { ...rest, ...waiting.current.get(id) });
      try {
        await api(`/api/brand-kits/${id}`, { method: "PATCH", json: patch });
        for (const k of Object.keys(patch)) delete wrong.current[`${id}.${k}`];
      } catch (e) {
        const err = e as Failure;
        const bad = Object.entries(err.data?.issues?.fieldErrors ?? {}).filter(([k]) => k in patch);
        if (bad.length) {
          for (const [k, v] of bad) wrong.current[`${id}.${k}`] = v[0];
          const rest = Object.fromEntries(Object.entries(patch).filter(([k]) => !bad.some(([b]) => b === k))) as Patch;
          if (Object.keys(rest).length) again(rest);
        } else if (!err.status || err.status >= 500 || err.status === 429) {
          again(patch);
          offline = true;
        } else if (err.status !== 404) report.current(e);
      }
    }
    busy.current = false;
    setErrors({ ...wrong.current });
    if (offline) {
      setState("offline");
      timer.current = setTimeout(() => void flush(), 5000);
    } else setState(Object.keys(wrong.current).length ? "check" : "saved");
  }, []);

  /** Changes a kit: `fn` gets the newest version, so uploads that finish late never undo other changes. */
  const change = useCallback(
    (id: string, fn: Patch | ((k: Kit) => Patch)) => {
      const kit = now.current.find((k) => k.id === id);
      if (!kit) return;
      const patch = typeof fn === "function" ? fn(kit) : fn;
      put(now.current.map((k) => (k.id === id ? { ...k, ...patch } : k)));
      waiting.current.set(id, { ...waiting.current.get(id), ...patch });
      setState("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 600);
    },
    [flush, put],
  );
  const changeAssets = useCallback((id: string, fn: (a: BrandAssets) => Partial<BrandAssets>) => change(id, (k) => ({ assets: { ...k.assets, ...fn(k.assets) } })), [change]);

  useEffect(() => {
    // the browser's Back button can bring an old copy of this page: start from what is saved
    api<{ kits: object[] }>("/api/brand-kits")
      .then((r) => {
        if (!waiting.current.size && !busy.current) put(r.kits.map(toKit));
      })
      .catch(() => undefined);
    const map = waiting.current;
    // leaving the page: send what is still waiting
    const send = () => {
      for (const [id, patch] of map) fetch(`/api/brand-kits/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch), keepalive: true }).catch(() => undefined);
      map.clear();
    };
    window.addEventListener("pagehide", send);
    return () => {
      window.removeEventListener("pagehide", send);
      clearTimeout(timer.current);
      send();
    };
  }, [put]);

  return { kits, now, put, state, errors, change, changeAssets };
}
