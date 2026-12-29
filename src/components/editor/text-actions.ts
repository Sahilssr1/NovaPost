"use client";
import { useRef } from "react";
import type { DesignElement, TextElement } from "@/lib/design/types";
import { fontWeights, loadFont, type FontListItem } from "@/lib/design/google-fonts";
import { fitText, withTextBox } from "./render-utils";
import { useEditor } from "./store";

/** Changes to text made in the right panel, in the toolbar and while typing on the page all go through here. */

/** Changes one or more texts; their boxes follow the letters. */
export function setText(ids: string[], patch: Partial<TextElement> | ((el: TextElement) => Partial<TextElement>), live?: boolean) {
  useEditor.getState().updateElements(ids, (el) => (el.type === "text" ? withTextBox(el, typeof patch === "function" ? patch(el) : patch) : {}) as Partial<DesignElement>, live);
}

/** A new font. It is loaded first (for at most two seconds), so the box is measured with the new letters. */
export async function setFont(els: TextElement[], family: string, item?: FontListItem) {
  const ws = item?.w ?? fontWeights(family);
  const weightFor = (el: TextElement) => (ws.includes(el.fontWeight) ? el.fontWeight : ws.reduce((a, b) => (Math.abs(b - el.fontWeight) < Math.abs(a - el.fontWeight) ? b : a)));
  const ready = loadFont(family)
    .then(() => Promise.all(els.map((el) => document.fonts.load(`${weightFor(el)} 24px "${family}"`, el.text))))
    .catch(() => undefined);
  await Promise.race([ready, new Promise((r) => setTimeout(r, 2000))]);
  setText(els.map((e) => e.id), (el) => ({ fontFamily: family, fontWeight: weightFor(el) }));
}

export const isBold = (el: TextElement) => el.fontWeight >= 700;
export function toggleBold(els: TextElement[]) {
  const on = els.every(isBold);
  setText(els.map((e) => e.id), (el) => {
    const ws = fontWeights(el.fontFamily);
    if (on) return { fontWeight: ws.includes(400) ? 400 : Math.min(...ws, 400) };
    const heavy = ws.filter((w) => w >= 700);
    return { fontWeight: heavy.includes(700) ? 700 : heavy.length ? Math.min(...heavy) : 700 };
  });
}

/** the size the letters really have ("shrink to fit" may have made them smaller) */
export const shownSize = (el: TextElement) => (el.autoFit ? Math.round(fitText(el) * 100) / 100 : el.fontSize);
/** Setting a size by hand ends "shrink to fit", otherwise the text would stay as it is. */
export function setSize(els: TextElement[], size: number | ((now: number) => number)) {
  setText(els.map((e) => e.id), (el) => {
    const now = shownSize(el);
    const v = Math.round(Math.max(4, Math.min(2000, typeof size === "function" ? size(now) : size)) * 100) / 100;
    return { fontSize: v, ...(el.autoFit && v > now ? { autoFit: false } : {}) };
  });
}
/** + and − steps that suit the size */
export const sizeStep = (v: number, dir: 1 | -1) => {
  const step = v < 24 ? 1 : v < 80 ? 2 : v < 200 ? 4 : 8;
  return dir > 0 ? (Math.floor(v / step) + 1) * step : (Math.ceil(v / step) - 1) * step;
};

/**
 * Typing: every letter shows in the design at once, and all of it together is one undo step (`done`).
 * The box is always worked out from how it was before typing began, so it grows and shrinks back.
 */
export function useTyping(id: string) {
  const base = useRef<TextElement | null>(null);
  const mine = useRef<DesignElement | null>(null);
  const find = () => {
    const s = useEditor.getState();
    const el = s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === id);
    return el?.type === "text" ? el : null;
  };
  return {
    write: (text: string) => {
      const cur = find();
      if (!cur || cur.text === text) return;
      if (cur !== mine.current) base.current = cur; // changed by something else meanwhile (font, size, undo…)
      const b = base.current ?? cur;
      useEditor.getState().updateElements([id], { x: b.x, y: b.y, width: b.width, height: b.height, ...withTextBox(b, { text }) } as Partial<DesignElement>, true);
      mine.current = find();
    },
    done: () => useEditor.getState().commit(),
  };
}
