import type { DesignDoc, DesignElement } from "./types";

/* Shared by the editor's Magic resize and server-side previews. */

/**
 * Re-lays a design out for a new canvas size. Elements keep their relative
 * position (by centre) and scale uniformly; full-bleed elements stretch.
 */
export function resizeDoc(doc: DesignDoc, W: number, H: number): DesignDoc {
  const sx = W / doc.width;
  const sy = H / doc.height;
  const s = Math.min(sx, sy);
  const pages = doc.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      const fullBleed = el.width >= doc.width * 0.95 && el.height >= doc.height * 0.95;
      const wide = el.width >= doc.width * 0.95;
      const tall = el.height >= doc.height * 0.95;
      const w = fullBleed || wide ? el.width * sx : el.width * s;
      const h = fullBleed || tall ? el.height * sy : el.height * s;
      const cx = (el.x + el.width / 2) * sx;
      const cy = (el.y + el.height / 2) * sy;
      const next: Record<string, unknown> = { ...el, x: cx - w / 2, y: cy - h / 2, width: w, height: h };
      if (el.type === "text") {
        next.fontSize = Math.max(4, el.fontSize * s);
        next.letterSpacing = el.letterSpacing * s;
        if (el.background) next.background = { ...el.background, padding: el.background.padding * s, radius: el.background.radius * s };
      }
      if ("cornerRadius" in el && typeof el.cornerRadius === "number") next.cornerRadius = el.cornerRadius * s;
      if (el.stroke) next.stroke = { ...el.stroke, width: el.stroke.width * s };
      if (el.shadow) next.shadow = { ...el.shadow, blur: el.shadow.blur * s, offsetX: el.shadow.offsetX * s, offsetY: el.shadow.offsetY * s };
      return next as DesignElement;
    }),
  }));
  return { ...doc, width: Math.round(W), height: Math.round(H), pages };
}
