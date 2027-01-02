"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DesignDoc } from "@/lib/design/types";
import { api, ApiError } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { captureThumbnail } from "./export";

export type SaveState = "saved" | "saving" | "dirty" | "error";

const WAIT_MS = 1200; // quiet time after a change before it is saved
/** quiet time after a save before the picture for My designs is made again */
const THUMB_WAIT_MS = 4_000;
const RETRY_MS = [4_000, 10_000, 30_000];
/** browsers allow a request to outlive its page up to 64 KB */
const KEEPALIVE_MAX = 60_000;
/** no internet or a busy server: trying again helps. A refused save (logged out, design deleted) won't change by itself. */
const worthRetrying = (e: unknown) => !(e instanceof ApiError) || e.status >= 500 || e.status === 408 || e.status === 429;

/** The last doc sent for each design while this tab is open; `updatedAt` is the server's time once it is stored. */
const sent = new Map<string, { doc: DesignDoc; updatedAt: number | null }>();

/**
 * Puts a design in the editor. Going back and forward in the browser reopens the page from memory with the design as it
 * was the first time, so a newer copy from this tab wins (otherwise the next save would undo the later edits).
 */
export function openDoc(id: string, doc: DesignDoc, updatedAt: number) {
  const mine = sent.get(id);
  const newer = mine && (mine.updatedAt === null || mine.updatedAt > updatedAt) ? mine : null;
  useEditor.getState().load(newer?.doc ?? doc, id);
  if (newer && newer.updatedAt === null) useEditor.setState({ dirty: 1 }); // it never reached the server: save it again
}

type Job = { dirty: number; keepalive: boolean; big: boolean; ctrl: AbortController; done: Promise<void> };

/**
 * Saves the open design by itself. Rules that keep edits safe:
 * - one save at a time, and a change made during a save is saved right after it
 * - a failed save is tried again, also when the internet comes back
 * - leaving in any way (Back, closing the tab, the browser's own back button) sends what isn't saved yet
 */
export function useAutosave(id: string, mode: "design" | "template", oldThumb = false) {
  const toast = useRef(useToast());
  const [state, setState] = useState<SaveState>("saved");
  const dirty = useEditor((s) => s.dirty);
  // The store holds one design for the whole app and already has the next one when this editor closes, so the last
  // state of *this* design is kept here. Another design's doc must never be saved under this id.
  const latest = useRef<{ doc: DesignDoc; dirty: number; pending: boolean } | null>(null);
  const read = useCallback(() => {
    const s = useEditor.getState();
    if (s.docId === id) latest.current = { doc: s.doc, dirty: s.dirty, pending: !!s.pending };
    return latest.current;
  }, [id]);

  const savedAt = useRef(0); // `dirty` of the last saved doc
  const job = useRef<Job | null>(null);
  const again = useRef(false);
  const fails = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // the picture on the home page and in My designs: made again after the last save, never left at an earlier state
  const thumbDue = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendThumb = useCallback(async () => {
    if (thumbDue.current) clearTimeout(thumbDue.current);
    thumbDue.current = null;
    if (useEditor.getState().docId !== id) return;
    const dataUrl = await captureThumbnail(720);
    if (dataUrl) await api(`/api/${mode === "design" ? "designs" : "admin/templates"}/${id}/thumbnail`, { method: "POST", json: { dataUrl } }).catch(() => undefined);
  }, [id, mode]);
  const open = useRef(true);

  // an old picture is made again once after opening, also when nothing is changed
  useEffect(() => {
    if (!oldThumb) return;
    const t = setTimeout(() => void sendThumb(), THUMB_WAIT_MS);
    return () => clearTimeout(t);
  }, [oldThumb, sendThumb]);

  const start = useCallback(
    (leaving = false): Promise<void> => {
      const now = read();
      // an unfinished gesture (dragging a slider) waits for its end, except when there is no later
      if (!now || (now.pending ? !leaving : now.dirty === savedAt.current)) return Promise.resolve();
      const { doc, dirty: d } = now;
      clearTimeout(retry.current);
      const design = mode === "design";
      const url = design ? `/api/designs/${id}` : `/api/admin/templates/${id}`;
      const body = JSON.stringify(design ? { data: doc } : { design: doc });
      const big = new Blob([body]).size > KEEPALIVE_MAX;
      const keepalive = leaving && !big;
      const ctrl = new AbortController();
      const mine: Job = { dirty: d, keepalive, big, ctrl, done: Promise.resolve() };
      job.current = mine;
      again.current = false;
      setState("saving");
      sent.set(id, { doc, updatedAt: null });
      mine.done = api<Partial<Record<"design" | "template", { updatedAt: string }>>>(url, { method: "PATCH", body, headers: { "Content-Type": "application/json" }, keepalive, signal: ctrl.signal }).then(
        (r) => {
          if (ctrl.signal.aborted) return job.current?.done; // a newer save took over
          const at = r.design?.updatedAt ?? r.template?.updatedAt;
          if (at && sent.get(id)?.doc === doc) sent.set(id, { doc, updatedAt: Date.parse(at) });
          job.current = null;
          savedAt.current = d;
          fails.current = 0;
          setState(read()?.dirty === d ? "saved" : "dirty");
          if (open.current) {
            if (thumbDue.current) clearTimeout(thumbDue.current);
            thumbDue.current = setTimeout(() => void sendThumb(), THUMB_WAIT_MS);
          }
          if (again.current) return start();
        },
        (e) => {
          if (ctrl.signal.aborted) return job.current?.done;
          job.current = null;
          fails.current += 1;
          setState("error");
          const retrying = open.current && worthRetrying(e);
          if (fails.current === 1) toast.current.error(retrying ? new Error("Couldn't save your last change. Trying again…") : open.current ? e : new Error("Your last change couldn't be saved."));
          if (retrying) retry.current = setTimeout(() => void start(), RETRY_MS[Math.min(fails.current, RETRY_MS.length) - 1]);
        },
      );
      return mine.done;
    },
    [id, mode, read, sendThumb],
  );

  /** Saves now. While a save is running it waits for that one, then saves what changed since. */
  const saveNow = useCallback((): Promise<void> => {
    if (!job.current) return start();
    again.current = true;
    return job.current.done;
  }, [start]);

  const unsaved = useCallback(() => {
    const s = read();
    return !!s && (s.pending || s.dirty !== savedAt.current);
  }, [read]);

  /** Saves everything, an unfinished gesture included. Gives false when the last change couldn't be saved. */
  const saveAll = useCallback(async () => {
    if (useEditor.getState().docId === id) useEditor.getState().commit();
    for (let i = 0; i < 3 && unsaved(); i++) {
      await saveNow();
      if (fails.current) break;
    }
    if (unsaved()) return false;
    if (thumbDue.current) await Promise.race([sendThumb(), new Promise((r) => setTimeout(r, 3000))]);
    return true;
  }, [id, saveNow, sendThumb, unsaved]);

  /** Something to finish before leaving: a change to save, or the picture for My designs. */
  const busy = useCallback(() => unsaved() || !!thumbDue.current, [unsaved]);

  useEffect(() => {
    if (dirty === savedAt.current) return;
    setState("dirty");
    const t = setTimeout(saveNow, WAIT_MS);
    return () => clearTimeout(t);
  }, [dirty, saveNow]);

  useEffect(() => {
    read();
    open.current = true;
    const stopWatching = useEditor.subscribe(read);
    /** The page may be gone in a moment: send the newest doc now, in a request that outlives the page if it is small enough. */
    const flush = () => {
      if (useEditor.getState().docId === id) useEditor.getState().commit();
      if (!unsaved()) return;
      const cur = job.current;
      if (cur && cur.dirty === read()?.dirty && (cur.keepalive || cur.big)) return; // already on its way
      cur?.ctrl.abort(); // stop the older save, so it can't arrive after this one
      void start(true);
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    const onOnline = () => unsaved() && void saveNow();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", onOnline);
      open.current = false;
      clearTimeout(retry.current);
      if (thumbDue.current) clearTimeout(thumbDue.current);
      // text still being typed is put in the design when its box closes, which is just after this
      setTimeout(() => {
        stopWatching();
        if (!open.current) flush();
      }, 0);
    };
  }, [id, read, saveNow, start, unsaved]);

  return useMemo(() => ({ state, saveNow, saveAll, unsaved, busy }), [state, saveNow, saveAll, unsaved, busy]);
}
