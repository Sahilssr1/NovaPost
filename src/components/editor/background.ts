"use client";
import type { DesignDoc, DesignElement } from "@/lib/design/types";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";

type Bg = Parameters<ReturnType<typeof useEditor.getState>["setBackground"]>[0];

/** The bottom-most picture that fills the whole page (a template's background art), if any. */
export function coverPicture(doc: DesignDoc, pageIndex: number): DesignElement | undefined {
  const W = doc.width, H = doc.height, tol = Math.max(W, H) * 0.02;
  return doc.pages[pageIndex]?.elements.find(
    (el) => el.type === "image" && !el.hidden && Math.abs(el.rotation ?? 0) < 0.5 && el.x <= tol && el.y <= tol && el.x + el.width >= W - tol && el.y + el.height >= H - tol,
  );
}

/**
 * Sets the page background. A template picture that covers the whole page would hide the new
 * colour, so it is taken away first; the Undo toast puts it back in its place.
 */
export function useSetBackground() {
  const toast = useToast();
  return (bg: Bg, allPages?: boolean) => {
    const st = useEditor.getState();
    const pages = allPages ? st.doc.pages.map((_, i) => i) : [st.pageIndex];
    const removed = pages
      .map((pi) => {
        const cover = coverPicture(st.doc, pi);
        return cover ? { pi, cover, at: st.doc.pages[pi].elements.findIndex((e) => e.id === cover.id) } : null;
      })
      .filter((r): r is { pi: number; cover: DesignElement; at: number } => !!r);
    if (removed.length) {
      const ids = new Set(removed.map((r) => r.cover.id));
      st.select(st.selected.filter((id) => !ids.has(id)));
      st.commitDoc((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, elements: p.elements.filter((e) => !ids.has(e.id)) })) }));
      toast.undo(removed.length > 1 ? "Background pictures removed" : "Background picture removed", () =>
        useEditor.getState().commitDoc((d) => ({
          ...d,
          pages: d.pages.map((p, i) => {
            let els = p.elements;
            for (const r of removed) if (r.pi === i && !els.some((e) => e.id === r.cover.id)) els = [...els.slice(0, r.at), r.cover, ...els.slice(r.at)];
            return els === p.elements ? p : { ...p, elements: els };
          }),
        })),
      );
    }
    useEditor.getState().setBackground(bg, allPages);
  };
}
