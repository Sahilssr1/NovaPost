"use client";
import type { DesignElement } from "@/lib/design/types";
import { boundsOf } from "./geometry";
import { editorRuntime } from "./runtime";
import { useEditor } from "./store";

export type Spot = { x: number; y: number };

/** What the canvas does with the thing being dragged from the left panel when it is let go there. */
export const dropAt: { current: ((at: Spot) => void) | null } = { current: null };
/** Makes a tile draggable onto the page. */
export const dragToPage = (put: (at: Spot) => void) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => {
    dropAt.current = put;
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("text/plain", "");
  },
  onDragEnd: () => {
    dropAt.current = null;
  },
});

/** The middle of what can be seen: the page's own middle, or, when zoomed in, the middle of the visible part. */
function middle(): Spot {
  const { doc, zoom } = useEditor.getState();
  const centre = { x: doc.width / 2, y: doc.height / 2 };
  const view = document.querySelector<HTMLElement>("[data-editor-canvas]");
  if (!view) return centre;
  const axis = (scroll: number, size: number, origin: number, page: number) => {
    const from = (scroll - origin) / zoom, to = (scroll + size - origin) / zoom;
    return from <= page / 2 && page / 2 <= to && to - from >= page * 0.75 ? page / 2 : Math.max(0, Math.min(page, (from + to) / 2));
  };
  return { x: axis(view.scrollLeft, view.clientWidth, editorRuntime.origin.x, doc.width), y: axis(view.scrollTop, view.clientHeight, editorRuntime.origin.y, doc.height) };
}

/** Adds new elements where they were dropped, else in the middle; never exactly on top of the last one. */
export function placeElements(els: DesignElement[], at?: Spot) {
  const s = useEditor.getState();
  const b = boundsOf(els);
  const to = at ?? middle();
  let dx = to.x - (b.x + b.width / 2), dy = to.y - (b.y + b.height / 2);
  if (!at) {
    const there = s.doc.pages[s.pageIndex].elements;
    const step = Math.min(s.doc.width, s.doc.height) * 0.03;
    const taken = () => there.some((e) => Math.abs(e.x - els[0].x - dx) < 1 && Math.abs(e.y - els[0].y - dy) < 1);
    for (let i = 0; i < 12 && taken(); i++) {
      dx += step;
      dy += step;
    }
  }
  s.addElements(els.map((e) => ({ ...e, x: Math.round((e.x + dx) * 100) / 100, y: Math.round((e.y + dy) * 100) / 100 })));
}
