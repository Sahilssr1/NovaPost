"use client";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { Coins, Eraser, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { ImageElement } from "@/lib/design/types";
import { api } from "@/lib/client";
import { useEditorCtx } from "./context";
import { boundsOf } from "./geometry";
import { loadDrawable } from "./render-utils";
import { useEditor } from "./store";

/** Photos being worked on (element id → when it started). Outside the button, so it goes on when the photo is deselected. */
const useJobs = create<{ jobs: Record<string, number> }>(() => ({ jobs: {} }));
const setJob = (id: string, start?: number) =>
  useJobs.setState(({ jobs }) => {
    const next = { ...jobs };
    if (start) next[id] = start;
    else delete next[id];
    return { jobs: next };
  });

/** How long it usually takes: learned from this customer's last photo. */
const KEY = "kx_removebg_ms";
const usualMs = () => {
  try {
    return Math.min(60_000, Math.max(4_000, Number(localStorage.getItem(KEY)) || 16_000));
  } catch {
    return 16_000;
  }
};

/** Cuts the background out of the user's own photo. Shows nothing while the remover is switched off. */
export function RemoveBgButton({ el, className }: { el: ImageElement; className?: string }) {
  const { ai } = useEditorCtx();
  const toast = useToast();
  const busy = useJobs((s) => !!s.jobs[el.id]);
  if (!ai?.features.backgroundRemoval) return null;
  const own = el.src.startsWith("/uploads/users/");
  const cost = ai.removeBgCost ?? 0;
  const label = `Remove background${cost ? ` (${cost} credit${cost === 1 ? "" : "s"})` : ""}`;

  const run = async () => {
    const start = Date.now();
    setJob(el.id, start);
    try {
      const r = await api<{ upload: { url: string } }>("/api/ai/remove-bg", { method: "POST", json: { src: el.src } });
      try {
        localStorage.setItem(KEY, String(Date.now() - start));
      } catch {}
      await loadDrawable(r.upload.url).catch(() => null); // ready before it is swapped in, so no grey box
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
      setJob(el.id);
    }
  };

  return (
    <button type="button" disabled={busy || !own} title={own ? label : "Works on photos you uploaded"} aria-label={label} onClick={run} className={className}>
      {busy ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Eraser className="size-4 shrink-0" />}
      {busy ? "Working…" : "Remove BG"}
      {!busy && cost > 0 && <span className="inline-flex items-center gap-0.5 font-bold text-muted"><Coins className="size-3" aria-hidden />{cost}</span>}
    </button>
  );
}

/** On the canvas, over each photo being worked on: a moving bar and about how long it still takes. */
export function RemovingOverlay({ ox, oy, zoom }: { ox: number; oy: number; zoom: number }) {
  const jobs = useJobs((s) => s.jobs);
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  return page?.elements.filter((e) => jobs[e.id]).map((e) => {
    const b = boundsOf([e]);
    return (
      <div key={e.id} className="pointer-events-none absolute z-10 grid place-items-center rounded-md bg-[#160C3D]/45" style={{ left: ox + b.x * zoom, top: oy + b.y * zoom, width: b.width * zoom, height: b.height * zoom }}>
        <Progress start={jobs[e.id]} />
      </div>
    );
  });
}

function Progress({ start }: { start: number }) {
  const [usual] = useState(usualMs);
  const [ms, setMs] = useState(() => Date.now() - start);
  useEffect(() => {
    const t = setInterval(() => setMs(Date.now() - start), 200);
    return () => clearInterval(t);
  }, [start]);
  // an estimate: even until 90% of the usual time, then slower, and full only when it is really done
  const part = ms / usual;
  const pct = Math.round(part < 0.9 ? part * 100 : 90 + 9 * (1 - Math.exp(-(part - 0.9) * 2)));
  const left = Math.ceil((usual - ms) / 1000);
  return (
    <div className="w-52 rounded-2xl bg-[#160C3D] p-3.5 text-white shadow-2xl">
      <p role="status" className="flex items-center gap-2 text-sm font-semibold"><Loader2 className="size-4 shrink-0 animate-spin text-[#FFD447]" aria-hidden /> Removing background</p>
      <div role="progressbar" aria-label="Removing background" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#7955E9,#FFD447)] transition-[width] duration-200 ease-linear" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-xs tabular-nums text-white/75"><span>{left > 1 ? `About ${left} seconds left` : ms < usual * 2.5 ? "Almost done…" : "Taking a little longer…"}</span><span>{pct}%</span></p>
    </div>
  );
}
