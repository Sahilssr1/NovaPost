"use client";
import { create } from "zustand";
import { nanoid } from "nanoid";
import type { Background, DesignDoc, DesignElement, DesignPage } from "@/lib/design/types";

/**
 * Editor state. The design document is immutable-updated; every committed
 * change pushes the previous doc onto the undo stack. Continuous gestures
 * (dragging a slider) use `preview` + `commit` so a drag is one undo step.
 */
const HISTORY_LIMIT = 80;

export type Guide = { orientation: "V" | "H"; pos: number };

type State = {
  doc: DesignDoc;
  pageIndex: number;
  selected: string[];
  past: DesignDoc[];
  future: DesignDoc[];
  /** doc before an in-progress continuous edit */
  pending: DesignDoc | null;
  zoom: number;
  fitZoom: number;
  editingTextId: string | null;
  /** image whose photo is being moved / zoomed inside its box (double-click) */
  adjustingImageId: string | null;
  guides: Guide[];
  clipboard: DesignElement[];
  dirty: number; // increments on each change; autosave compares
  playTime: number | null; // ms, during animation preview / video export
  exporting: boolean;
};

type Actions = {
  /** id of the design (or template) the loaded doc belongs to; an editor must never save another one's doc */
  docId: string;
  load: (doc: DesignDoc, id: string) => void;
  setPage: (i: number) => void;
  select: (ids: string[], additive?: boolean) => void;
  setZoom: (z: number) => void;
  setFitZoom: (z: number) => void;
  setEditingText: (id: string | null) => void;
  setAdjustingImage: (id: string | null) => void;
  setGuides: (g: Guide[]) => void;
  setPlayTime: (t: number | null) => void;
  setExporting: (v: boolean) => void;
  /** replace the doc with history */
  commitDoc: (fn: (d: DesignDoc) => DesignDoc) => void;
  /** live change without history (call commit() at the end of the gesture) */
  preview: (fn: (d: DesignDoc) => DesignDoc) => void;
  commit: () => void;
  updateElements: (ids: string[], patch: Partial<DesignElement> | ((el: DesignElement) => Partial<DesignElement>), live?: boolean) => void;
  addElements: (els: DesignElement[]) => void;
  removeSelected: () => void;
  duplicateSelected: () => void;
  copy: () => void;
  paste: () => void;
  reorder: (dir: "forward" | "backward" | "front" | "back") => void;
  group: () => void;
  ungroup: () => void;
  setBackground: (bg: Background, allPages?: boolean) => void;
  addPage: (duplicate?: boolean) => void;
  removePage: (i: number) => void;
  movePage: (from: number, to: number) => void;
  undo: () => void;
  redo: () => void;
};

const mapPage = (d: DesignDoc, i: number, fn: (p: DesignPage) => DesignPage): DesignDoc => ({ ...d, pages: d.pages.map((p, k) => (k === i ? fn(p) : p)) });

export const useEditor = create<State & Actions>((set, get) => {
  const push = (next: DesignDoc, extra: Partial<State> = {}) => {
    const { doc, past, pending } = get();
    const base = pending ?? doc;
    set({ doc: next, past: [...past, base].slice(-HISTORY_LIMIT), future: [], pending: null, dirty: get().dirty + 1, ...extra });
  };
  const page = () => get().doc.pages[get().pageIndex];
  /** include all members of any selected group */
  const expand = (ids: string[]) => {
    const els = page()?.elements ?? [];
    const groups = new Set(els.filter((e) => ids.includes(e.id) && e.groupId).map((e) => e.groupId));
    return els.filter((e) => ids.includes(e.id) || (e.groupId && groups.has(e.groupId))).map((e) => e.id);
  };

  return {
    doc: { schemaVersion: 1, width: 1080, height: 1080, pages: [{ id: "p", background: { type: "solid", color: "#fff" }, elements: [] }] },
    pageIndex: 0,
    selected: [],
    past: [],
    future: [],
    pending: null,
    zoom: 0.5,
    fitZoom: 0.5,
    editingTextId: null, adjustingImageId: null,
    guides: [],
    clipboard: [],
    dirty: 0,
    playTime: null,
    exporting: false,

    docId: "",
    load: (doc, docId) => set({ doc, docId, past: [], future: [], pending: null, selected: [], pageIndex: 0, dirty: 0 }),
    setPage: (i) => set({ pageIndex: Math.max(0, Math.min(i, get().doc.pages.length - 1)), selected: [], editingTextId: null, adjustingImageId: null }),
    select: (ids, additive) => {
      const next = expand(ids);
      if (additive) {
        const cur = new Set(get().selected);
        const allIn = next.every((id) => cur.has(id));
        next.forEach((id) => (allIn ? cur.delete(id) : cur.add(id)));
        set({ selected: [...cur] });
      } else set({ selected: next });
    },
    setZoom: (z) => set({ zoom: Math.max(0.05, Math.min(4, z)) }),
    setFitZoom: (z) => set({ fitZoom: z }),
    setEditingText: (id) => set({ editingTextId: id }),
    setAdjustingImage: (id) => set({ adjustingImageId: id }),
    setGuides: (g) => set({ guides: g }),
    setPlayTime: (t) => set({ playTime: t }),
    setExporting: (v) => set({ exporting: v }),

    commitDoc: (fn) => push(fn(get().pending ? get().doc : get().doc)),
    preview: (fn) => {
      const { pending, doc } = get();
      set({ pending: pending ?? doc, doc: fn(doc) });
    },
    commit: () => {
      const { pending, doc } = get();
      if (!pending) return;
      if (pending === doc) return set({ pending: null });
      set({ past: [...get().past, pending].slice(-HISTORY_LIMIT), future: [], pending: null, dirty: get().dirty + 1 });
    },
    updateElements: (ids, patch, live) => {
      if (!ids.length) return;
      const fn = (d: DesignDoc) =>
        mapPage(d, get().pageIndex, (p) => ({
          ...p,
          elements: p.elements.map((e) => (ids.includes(e.id) ? ({ ...e, ...(typeof patch === "function" ? patch(e) : patch) } as DesignElement) : e)),
        }));
      if (live) get().preview(fn);
      else push(fn(get().doc));
    },
    addElements: (els) => {
      push(mapPage(get().doc, get().pageIndex, (p) => ({ ...p, elements: [...p.elements, ...els] })), { selected: els.map((e) => e.id) });
    },
    removeSelected: () => {
      const ids = get().selected;
      const els = page().elements.filter((e) => ids.includes(e.id) && !e.locked).map((e) => e.id);
      if (!els.length) return;
      push(mapPage(get().doc, get().pageIndex, (p) => ({ ...p, elements: p.elements.filter((e) => !els.includes(e.id)) })), { selected: [] });
    },
    duplicateSelected: () => {
      const ids = get().selected;
      const src = page().elements.filter((e) => ids.includes(e.id));
      if (!src.length) return;
      const gmap = new Map<string, string>();
      const copies = src.map((e) => ({ ...structuredClone(e), id: nanoid(10), x: e.x + 24, y: e.y + 24, locked: false, groupId: e.groupId ? (gmap.get(e.groupId) ?? gmap.set(e.groupId, nanoid(8)).get(e.groupId)) : undefined }));
      get().addElements(copies as DesignElement[]);
    },
    copy: () => {
      const ids = get().selected;
      set({ clipboard: structuredClone(page().elements.filter((e) => ids.includes(e.id))) });
    },
    paste: () => {
      const clip = get().clipboard;
      if (!clip.length) return;
      const gmap = new Map<string, string>();
      const copies = clip.map((e) => ({ ...structuredClone(e), id: nanoid(10), x: e.x + 24, y: e.y + 24, groupId: e.groupId ? (gmap.get(e.groupId) ?? gmap.set(e.groupId, nanoid(8)).get(e.groupId)) : undefined }));
      set({ clipboard: copies as DesignElement[] });
      get().addElements(copies as DesignElement[]);
    },
    reorder: (dir) => {
      const ids = new Set(get().selected);
      if (!ids.size) return;
      push(
        mapPage(get().doc, get().pageIndex, (p) => {
          const els = [...p.elements];
          const sel = els.filter((e) => ids.has(e.id));
          const rest = els.filter((e) => !ids.has(e.id));
          if (dir === "front") return { ...p, elements: [...rest, ...sel] };
          if (dir === "back") return { ...p, elements: [...sel, ...rest] };
          // step one position, keeping selection order
          if (dir === "forward") {
            for (let i = els.length - 2; i >= 0; i--) if (ids.has(els[i].id) && !ids.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]];
          } else {
            for (let i = 1; i < els.length; i++) if (ids.has(els[i].id) && !ids.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]];
          }
          return { ...p, elements: els };
        }),
      );
    },
    group: () => {
      const ids = get().selected;
      if (ids.length < 2) return;
      get().updateElements(ids, { groupId: nanoid(8) });
    },
    ungroup: () => {
      const ids = get().selected;
      get().updateElements(ids, { groupId: undefined });
    },
    setBackground: (bg, allPages) => {
      const d = get().doc;
      push({ ...d, pages: d.pages.map((p, i) => (allPages || i === get().pageIndex ? { ...p, background: bg } : p)) });
    },
    addPage: (duplicate) => {
      const d = get().doc;
      const cur = d.pages[get().pageIndex];
      const np: DesignPage = duplicate
        ? { ...structuredClone(cur), id: nanoid(8), elements: cur.elements.map((e) => ({ ...structuredClone(e), id: nanoid(10) })) }
        : { id: nanoid(8), background: structuredClone(cur.background.type === "image" ? { type: "solid" as const, color: "#ffffff" } : cur.background), elements: [] };
      const pages = [...d.pages];
      pages.splice(get().pageIndex + 1, 0, np);
      push({ ...d, pages }, { pageIndex: get().pageIndex + 1, selected: [] });
    },
    removePage: (i) => {
      const d = get().doc;
      if (d.pages.length <= 1) return;
      push({ ...d, pages: d.pages.filter((_, k) => k !== i) }, { pageIndex: Math.max(0, Math.min(get().pageIndex, d.pages.length - 2)), selected: [] });
    },
    movePage: (from, to) => {
      const d = get().doc;
      if (to < 0 || to >= d.pages.length) return;
      const pages = [...d.pages];
      const [p] = pages.splice(from, 1);
      pages.splice(to, 0, p);
      push({ ...d, pages }, { pageIndex: to });
    },
    undo: () => {
      const { past, doc, future } = get();
      if (!past.length) return;
      const prev = past[past.length - 1];
      set({ doc: prev, past: past.slice(0, -1), future: [doc, ...future], pending: null, dirty: get().dirty + 1, pageIndex: Math.min(get().pageIndex, prev.pages.length - 1), editingTextId: null, adjustingImageId: null });
    },
    redo: () => {
      const { past, doc, future } = get();
      if (!future.length) return;
      const next = future[0];
      set({ doc: next, past: [...past, doc], future: future.slice(1), pending: null, dirty: get().dirty + 1, pageIndex: Math.min(get().pageIndex, next.pages.length - 1), editingTextId: null, adjustingImageId: null });
    },
  };
});

export const currentPage = () => {
  const s = useEditor.getState();
  return s.doc.pages[s.pageIndex];
};

export function selectedElements(): DesignElement[] {
  const s = useEditor.getState();
  const p = s.doc.pages[s.pageIndex];
  return p ? p.elements.filter((e) => s.selected.includes(e.id)) : [];
}
