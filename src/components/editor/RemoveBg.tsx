"use client";
import { useState } from "react";
import { Coins, Eraser } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { ImageElement } from "@/lib/design/types";
import { api } from "@/lib/client";
import { useEditorCtx } from "./context";
import { useEditor } from "./store";

/** Cuts the background out of the user's own photo. Shows nothing while the remover is switched off. */
export function RemoveBgButton({ el, className }: { el: ImageElement; className?: string }) {
  const { ai } = useEditorCtx();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!ai?.features.backgroundRemoval) return null;
  const own = el.src.startsWith("/uploads/users/");
  const cost = ai.removeBgCost ?? 0;
  const label = `Remove background${cost ? ` (${cost} credit${cost === 1 ? "" : "s"})` : ""}`;

  const run = async () => {
    setBusy(true);
    toast.info("Removing the background. This can take up to a minute.");
    try {
      const r = await api<{ upload: { url: string } }>("/api/ai/remove-bg", { method: "POST", json: { src: el.src } });
      // meanwhile the page may have changed, or the photo been replaced or deleted
      const { doc, pageIndex, updateElements } = useEditor.getState();
      const now = doc.pages[pageIndex]?.elements.find((e) => e.id === el.id);
      if (now?.type === "image" && now.src === el.src) {
        updateElements([el.id], { src: r.upload.url });
        toast.success("Background removed");
      } else toast.success("Background removed. The picture is in your Uploads.");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" disabled={busy || !own} title={own ? label : "Works on photos you uploaded"} aria-label={label} onClick={run} className={className}>
      <Eraser className="size-4 shrink-0" />
      {busy ? "Working…" : "Remove BG"}
      {!busy && cost > 0 && <span className="inline-flex items-center gap-0.5 font-bold text-muted"><Coins className="size-3" aria-hidden />{cost}</span>}
    </button>
  );
}
