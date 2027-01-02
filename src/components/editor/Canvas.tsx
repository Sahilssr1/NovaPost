"use client";
import Konva from "konva";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ellipse, Group, Image as KImage, Layer, Line, Path, Rect, Shape, Stage, Text, Transformer } from "react-konva";
import type { DesignElement, DesignPage, IconElement, ImageElement, ShapeElement, TextElement } from "@/lib/design/types";
import { nanoid } from "nanoid";
import { useEditor, type Guide } from "./store";
import { useEditorCtx } from "./context";
import { ContextMenu, ElementToolbar } from "./ElementToolbar";
import { RemovingOverlay } from "./RemoveBg";
import { useTyping } from "./text-actions";
import { dropAt } from "./place";
import { editorRuntime } from "./runtime";
import { anchorsFor, boundsOf, coverCrop, isCorner, minSize, nearest, resizePatch, snapLines, withSize, type Box, type SnapLines } from "./geometry";
import { HindiSuggestions, HindiToggle, useHindiTyping } from "./hindi";
import { animState, cropFor, curvedText, fillProps, filterImage, fitText, fontStack, fontStyle, iconUrl, imageSize, setImageCap, textBlockHeight, tintImage, useImage, withTextBox } from "./render-utils";
import { BASELINE, colorAt, isCurved, shownText, textLayers, type TextLayer } from "@/lib/design/text-effects";
import { createPlayer, type LottiePlayer } from "./lottie";
import { framePath } from "@/lib/design/frames";

Konva.pixelRatio = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;

const BRAND = "#7955E9";
const lastDown = { id: "", t: 0 };
/** how close (screen pixels) something must come to a line to stick to it */
const SNAP = 6;
/** the round turn handle sits this far below the element */
const ROTATE_GAP = 30;
/** Space around the page. Phones need the room for the page itself. */
const padFor = (w: number) => (w < 500 ? 22 : 48);
const r2 = (v: number) => Math.round(v * 100) / 100;

export function Canvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600 });
  const doc = useEditor((s) => s.doc);
  setImageCap(Math.max(doc.width, doc.height));
  const pageIndex = useEditor((s) => s.pageIndex);
  const zoom = useEditor((s) => s.zoom);
  const page = doc.pages[pageIndex];

  // Container size → fit zoom. A page that fits the screen keeps fitting it when a panel opens or a phone is turned.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let first = true;
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w < 60 || h < 60) return; // not laid out yet
      setBox({ w, h });
      const pad = padFor(w) * 2;
      const fit = Math.max(0.05, Math.min((w - pad) / doc.width, (h - pad) / doc.height, 2));
      const s = useEditor.getState();
      const fitted = first || Math.abs(s.zoom - s.fitZoom) < 0.0005;
      s.setFitZoom(fit);
      if (fitted) s.setZoom(fit);
      first = false;
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc.width, doc.height]);

  const pad = padFor(box.w);
  const pw = doc.width * zoom;
  const ph = doc.height * zoom;
  const stageW = Math.max(box.w, Math.ceil(pw + pad * 2));
  const stageH = Math.max(box.h, Math.ceil(ph + pad * 2));
  const ox = Math.round((stageW - pw) / 2);
  const oy = Math.round((stageH - ph) / 2);
  editorRuntime.origin = { x: ox, y: oy };

  // zooming keeps the point under the pointer (or the middle of the screen) where it is
  const view = useRef({ zoom, ox, oy, left: 0, top: 0 });
  const focus = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const v = view.current;
    if (v.zoom !== zoom) {
      const f = focus.current ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
      el.scrollLeft = ox + ((v.left + f.x - v.ox) / v.zoom) * zoom - f.x;
      el.scrollTop = oy + ((v.top + f.y - v.oy) / v.zoom) * zoom - f.y;
    }
    focus.current = null;
    view.current = { zoom, ox, oy, left: el.scrollLeft, top: el.scrollTop };
  }, [zoom, ox, oy]);

  const stopGesture = useRef<() => void>(() => undefined);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const at = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    const zoomTo = (z: number, p: { x: number; y: number }) => {
      const before = useEditor.getState().zoom;
      focus.current = p;
      useEditor.getState().setZoom(z);
      if (useEditor.getState().zoom === before) focus.current = null;
    };
    const onScroll = () => {
      view.current.left = el.scrollLeft;
      view.current.top = el.scrollTop;
    };
    // ctrl/cmd + wheel, or two fingers on a touchpad
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const d = Math.max(-120, Math.min(120, e.deltaY));
      zoomTo(useEditor.getState().zoom * Math.exp(-d * (Math.abs(d) < 40 ? 0.01 : 0.0012)), at(e.clientX, e.clientY));
    };
    // two fingers on the screen: zoom and move the page
    let pinch: { d: number; zoom: number; x: number; y: number } | null = null;
    const two = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]];
      return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, ...at((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) };
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      stopGesture.current();
      const t = two(e);
      pinch = { ...t, zoom: useEditor.getState().zoom };
      e.preventDefault();
      e.stopPropagation();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.touches.length < 2) return;
      const t = two(e);
      el.scrollLeft -= t.x - pinch.x;
      el.scrollTop -= t.y - pinch.y;
      onScroll();
      pinch.x = t.x;
      pinch.y = t.y;
      zoomTo((pinch.zoom * t.d) / pinch.d, t);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!pinch) return;
      e.stopPropagation();
      if (e.touches.length === 0) pinch = null; // the last finger lifting must not count as a tap
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: false, capture: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    el.addEventListener("touchend", onTouchEnd, { capture: true });
    el.addEventListener("touchcancel", onTouchEnd, { capture: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart, { capture: true });
      el.removeEventListener("touchmove", onTouchMove, { capture: true });
      el.removeEventListener("touchend", onTouchEnd, { capture: true });
      el.removeEventListener("touchcancel", onTouchEnd, { capture: true });
    };
  }, []);

  return (
    <div
      className="relative size-full overflow-hidden"
      // things dragged here from the left panel
      onDragOver={(e) => {
        if (!dropAt.current) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(e) => {
        const r = wrapRef.current?.getBoundingClientRect();
        const put = dropAt.current;
        dropAt.current = null;
        if (!put || !r) return;
        e.preventDefault();
        put({ x: (e.clientX - r.left + wrapRef.current!.scrollLeft - ox) / zoom, y: (e.clientY - r.top + wrapRef.current!.scrollTop - oy) / zoom });
      }}
    >
      <div ref={wrapRef} className="relative size-full touch-none overflow-auto bg-[#eceaf3]" data-editor-canvas>
        {page && <StageView page={page} width={stageW} height={stageH} ox={ox} oy={oy} zoom={zoom} docW={doc.width} docH={doc.height} wrapRef={wrapRef} stopGesture={stopGesture} />}
        <RemovingOverlay ox={ox} oy={oy} zoom={zoom} />
      </div>
      <ElementToolbar wrapRef={wrapRef} ox={ox} oy={oy} zoom={zoom} box={box} />
    </div>
  );
}

const coarsePointer = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** The look of the handles: dots on the corners, bars on the sides, a round turn button below. Bigger under a finger. */
function styleAnchor(a: Konva.Rect) {
  const tr = a.getParent() as unknown as Konva.Transformer | null;
  if (!tr) return;
  const touch = coarsePointer();
  const name = a.name().split(" ")[0];
  const dot = touch ? 16 : 12, bar = touch ? 8 : 6;
  const w = Math.abs(tr.width()), h = Math.abs(tr.height());
  const size = (sw: number, sh: number) => a.setAttrs({ width: sw, height: sh, offsetX: sw / 2, offsetY: sh / 2, cornerRadius: Math.min(sw, sh) / 2 });
  a.setAttrs({ hitStrokeWidth: touch ? 22 : 10, shadowColor: "#000", shadowBlur: 4, shadowOpacity: 0.22, shadowOffsetY: 1, shadowForStrokeEnabled: false });
  if (name === "rotater") {
    const s = touch ? 26 : 22;
    size(s, s);
    a.y(h + ROTATE_GAP);
    a.sceneFunc(drawTurnButton);
    a.hitFunc(hitTurnButton);
  } else if (name === "middle-left" || name === "middle-right") size(bar, Math.min(touch ? 28 : 22, Math.max(8, h * 0.6)));
  else if (name === "top-center" || name === "bottom-center") size(Math.min(touch ? 28 : 22, Math.max(8, w * 0.6)), bar);
  else size(dot, dot);
}
const circlePath = (ctx: Konva.Context, r: number) => {
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2, false);
  ctx.closePath();
};
function drawTurnButton(ctx: Konva.Context, shape: Konva.Shape) {
  const r = shape.width() / 2;
  circlePath(ctx, r);
  ctx.fillStrokeShape(shape);
  const g = ctx._context, k = r * 0.46;
  const end = Math.PI * 1.2;
  g.save();
  g.shadowColor = "transparent";
  g.strokeStyle = g.fillStyle = BRAND;
  g.lineWidth = 1.7;
  g.lineCap = "round";
  g.beginPath();
  g.arc(r, r, k, -Math.PI * 0.35, end);
  g.stroke();
  // arrow head at the start of the arc
  const ax = r + Math.cos(-Math.PI * 0.35) * k, ay = r + Math.sin(-Math.PI * 0.35) * k;
  g.beginPath();
  g.moveTo(ax - k * 0.85, ay - k * 0.1);
  g.lineTo(ax + k * 0.2, ay - k * 0.75);
  g.lineTo(ax + k * 0.25, ay + k * 0.5);
  g.closePath();
  g.fill();
  g.restore();
}
function hitTurnButton(ctx: Konva.Context, shape: Konva.Shape) {
  circlePath(ctx, shape.width() / 2);
  ctx.fillStrokeShape(shape);
}

type Pull = {
  /** the elements and their boxes as they were when the gesture began */
  els: Map<string, DesignElement>;
  anchor: string;
  lines: SnapLines;
  /** the opposite corner and the direction to the pulled one, on the screen */
  from: { x: number; y: number; dx: number; dy: number } | null;
  ratio: number;
  evt: MouseEvent | TouchEvent | null;
  moved: boolean;
};
type Move = { els: DesignElement[]; box: Box; lines: SnapLines; stopped?: boolean };

function StageView({ page, width, height, ox, oy, zoom, docW, docH, wrapRef, stopGesture }: { page: DesignPage; width: number; height: number; ox: number; oy: number; zoom: number; docW: number; docH: number; wrapRef: React.RefObject<HTMLDivElement | null>; stopGesture: React.RefObject<() => void> }) {
  const stageRef = useRef<Konva.Stage>(null);
  const contentRef = useRef<Konva.Layer>(null);
  const uiRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const selected = useEditor((s) => s.selected);
  const guides = useEditor((s) => s.guides);
  const editingTextId = useEditor((s) => s.editingTextId);
  const adjustingImageId = useEditor((s) => s.adjustingImageId);
  const exporting = useEditor((s) => s.exporting);
  const playing = useEditor((s) => s.playTime != null);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [fontsTick, setFontsTick] = useState(0);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const { openTab, setReplaceTarget } = useEditorCtx();

  /** the drawn node of every element, by id (never look one up by a "#id" text: ids may start with a number) */
  const nodes = useRef(new Map<string, Konva.Group>());
  const register = useCallback((id: string, n: Konva.Group | null) => {
    if (n) nodes.current.set(id, n);
    else nodes.current.delete(id);
  }, []);
  const pull = useRef<Pull | null>(null);
  const move = useRef<Move | null>(null);
  /** one finger on the empty page moves the view */
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const live = useRef({ page, zoom, ox, oy, docW, docH });
  live.current = { page, zoom, ox, oy, docW, docH };

  useEffect(() => {
    editorRuntime.stage = stageRef.current;
    editorRuntime.contentLayer = contentRef.current;
    editorRuntime.uiLayer = uiRef.current;
  });

  // re-measure text when web fonts arrive
  useEffect(() => {
    const bump = () => setFontsTick((t) => t + 1);
    document.fonts.addEventListener?.("loadingdone", bump);
    document.fonts.ready.then(bump);
    return () => document.fonts.removeEventListener?.("loadingdone", bump);
  }, []);

  // handles around the selection
  useLayoutEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    if (tr.isTransforming()) return tr.forceUpdate();
    const els = page.elements.filter((e) => selected.includes(e.id) && e.id !== editingTextId && e.id !== adjustingImageId);
    const locked = els.some((e) => e.locked);
    tr.nodes(els.map((e) => nodes.current.get(e.id)).filter((n): n is Konva.Group => !!n));
    tr.resizeEnabled(!locked);
    tr.rotateEnabled(!locked);
    tr.borderDash(locked ? [5, 4] : []);
    tr.enabledAnchors(anchorsFor(els, zoom));
    // corners keep the shape's proportions; Shift frees them for shapes
    tr.shiftBehavior(els.length === 1 && els[0].type === "shape" ? "inverted" : "none");
    tr.forceUpdate();
    tr.getLayer()?.batchDraw();
  }, [page, selected, editingTextId, adjustingImageId, zoom, fontsTick]);

  /* ---- selection ---- */
  const isLocked = (n: Konva.Node) => {
    const id = (n.name() === "el" ? n : n.findAncestor(".el"))?.id();
    return !!id && !!live.current.page.elements.find((e) => e.id === id)?.locked;
  };
  /** right-click: choose what is under the mouse and show its menu */
  const onMenu = (e: Konva.KonvaEventObject<PointerEvent>) => {
    e.evt.preventDefault();
    const s = useEditor.getState();
    if (coarsePointer() || s.playTime != null || s.adjustingImageId || s.gesture) return;
    if (s.editingTextId) s.setEditingText(null);
    const id = (e.target.name() === "el" ? e.target : e.target.findAncestor(".el"))?.id();
    if (!id) s.select([]);
    else if (!s.selected.includes(id)) s.select([id]);
    setMenu({ x: e.evt.clientX, y: e.evt.clientY });
  };
  const onStageDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const target = e.target;
    // a locked element (often the background art) doesn't move, so a selection box may start on it
    if (target !== target.getStage() && target.name() !== "page-bg" && !isLocked(target)) return;
    if ("button" in e.evt && e.evt.button !== 0) return;
    const s = useEditor.getState();
    if (s.editingTextId) s.setEditingText(null);
    const shift = "shiftKey" in e.evt && e.evt.shiftKey;
    if (!shift) s.select([]);
    if ("touches" in e.evt) {
      const w = wrapRef.current;
      const t = e.evt.touches[0];
      if (w && t) pan.current = { x: t.clientX, y: t.clientY, left: w.scrollLeft, top: w.scrollTop };
      return;
    }
    const pos = stageRef.current!.getPointerPosition();
    if (pos) setMarquee({ x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y });
  };
  const onStageMove = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const p = pan.current;
    if (p && "touches" in e.evt && wrapRef.current && e.evt.touches[0]) {
      wrapRef.current.scrollLeft = p.left - (e.evt.touches[0].clientX - p.x);
      wrapRef.current.scrollTop = p.top - (e.evt.touches[0].clientY - p.y);
      return;
    }
    if (!marquee) return;
    const pos = stageRef.current!.getPointerPosition();
    if (pos) setMarquee({ ...marquee, x1: pos.x, y1: pos.y });
  };
  const onStageUp = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    pan.current = null;
    if (!marquee) return;
    const r = { x: Math.min(marquee.x0, marquee.x1), y: Math.min(marquee.y0, marquee.y1), width: Math.abs(marquee.x1 - marquee.x0), height: Math.abs(marquee.y1 - marquee.y0) };
    setMarquee(null);
    if (r.width < 4 && r.height < 4) return;
    const ids = page.elements
      .filter((el) => !el.hidden && !el.locked)
      .filter((el) => {
        const b = boundsOf([el]);
        return Konva.Util.haveIntersection(r, { x: ox + b.x * zoom, y: oy + b.y * zoom, width: b.width * zoom, height: b.height * zoom });
      })
      .map((el) => el.id);
    const shift = "shiftKey" in e.evt && e.evt.shiftKey;
    useEditor.getState().select(shift ? [...useEditor.getState().selected, ...ids] : ids);
  };
  // letting go outside the canvas ends the selection box too
  useEffect(() => {
    if (!marquee) return;
    const end = (e: MouseEvent) => !wrapRef.current?.contains(e.target as Node) && setMarquee(null);
    window.addEventListener("mouseup", end);
    return () => window.removeEventListener("mouseup", end);
  }, [marquee, wrapRef]);

  /* ---- moving ---- */
  const onDragStart = useCallback((id: string, evt: MouseEvent | TouchEvent) => {
    const s = useEditor.getState();
    if (!s.selected.includes(id)) s.select([id], "shiftKey" in evt && evt.shiftKey);
    if (move.current) return; // the other elements of the same selection
    const { page, docW, docH } = live.current;
    const ids = new Set(useEditor.getState().selected);
    const els = page.elements.filter((e) => ids.has(e.id));
    // Alt + drag: a copy stays where the original was
    if (evt.altKey) {
      const copies = structuredClone(els).map((e) => ({ ...e, id: nanoid(10) }));
      const groups = new Map<string, string>();
      for (const c of copies) if (c.groupId) c.groupId = groups.get(c.groupId) ?? groups.set(c.groupId, nanoid(8)).get(c.groupId);
      s.preview((d) => ({ ...d, pages: d.pages.map((p, i) => (i === s.pageIndex ? { ...p, elements: p.elements.flatMap((e) => (ids.has(e.id) ? [copies.find((c, k) => els[k].id === e.id)!, e] : [e])) } : p)) }));
    }
    move.current = { els, box: boundsOf(els), lines: snapLines(page.elements, ids, { width: docW, height: docH }) };
    s.setGesture("move");
  }, []);

  /** Every element of the selection asks for its place: the same shift for all, stuck to lines when close to one. */
  const onDragMove = useCallback((id: string, node: Konva.Group, evt: MouseEvent | TouchEvent) => {
    const m = move.current;
    const el = m?.els.find((e) => e.id === id);
    if (!m || !el) return;
    if (el.locked || m.stopped) return void node.position({ x: el.x, y: el.y });
    let dx = node.x() - el.x, dy = node.y() - el.y;
    const found: Guide[] = [];
    const shift = "shiftKey" in evt && evt.shiftKey;
    if (shift) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0); // straight across or straight down
    if (!evt.ctrlKey && !evt.metaKey) {
      const reach = SNAP / live.current.zoom, b = m.box;
      const v = shift && !dx ? null : nearest([b.x + dx, b.x + dx + b.width / 2, b.x + dx + b.width], m.lines.v, reach);
      const h = shift && !dy ? null : nearest([b.y + dy, b.y + dy + b.height / 2, b.y + dy + b.height], m.lines.h, reach);
      if (v) {
        dx += v.d;
        found.push({ orientation: "V", pos: v.at });
      }
      if (h) {
        dy += h.d;
        found.push({ orientation: "H", pos: h.at });
      }
    }
    node.position({ x: el.x + dx, y: el.y + dy });
    useEditor.getState().setGuides(found);
  }, []);

  const onDragEnd = useCallback(() => {
    const m = move.current;
    if (!m) return;
    move.current = null;
    const s = useEditor.getState();
    s.setGuides([]);
    s.setGesture(null);
    const pos = new Map<string, { x: number; y: number }>();
    for (const el of m.els) {
      const n = nodes.current.get(el.id);
      if (!n) continue;
      if (m.stopped || el.locked) n.position({ x: el.x, y: el.y });
      else pos.set(el.id, { x: r2(n.x()), y: r2(n.y()) });
    }
    if (m.els.some((e) => pos.has(e.id) && (pos.get(e.id)!.x !== e.x || pos.get(e.id)!.y !== e.y))) s.updateElements([...pos.keys()], (el) => pos.get(el.id) ?? {});
    else s.commit();
  }, []);

  /* ---- resizing and turning ---- */
  const onTransformStart = () => {
    const tr = trRef.current!;
    const anchor = tr.getActiveAnchor() ?? "";
    const s = useEditor.getState();
    const ids = new Set(tr.nodes().map((n) => n.id()));
    const els = page.elements.filter((e) => ids.has(e.id));
    let from: Pull["from"] = null;
    if (isCorner(anchor)) {
      const [ty, tx] = anchor.split("-");
      const opposite = tr.findOne(`.${ty === "top" ? "bottom" : "top"}-${tx === "left" ? "right" : "left"}`)!.getAbsolutePosition();
      const own = tr.findOne(`.${anchor}`)!.getAbsolutePosition();
      const len = Math.hypot(own.x - opposite.x, own.y - opposite.y) || 1;
      from = { ...opposite, dx: (own.x - opposite.x) / len, dy: (own.y - opposite.y) / len };
    }
    pull.current = { els: new Map(els.map((e) => [e.id, e])), anchor, lines: snapLines(page.elements, ids, { width: docW, height: docH }), from, ratio: tr.width() / Math.max(0.01, tr.height()), evt: null, moved: false };
    s.setGesture(anchor === "rotater" ? "rotate" : "resize");
  };
  /** Shift + corner on a single shape: free width and height. */
  const isFree = (g: Pull) => !!g.evt?.shiftKey && isCorner(g.anchor) && g.els.size === 1 && [...g.els.values()][0].type === "shape";

  /** Where a handle may go: a corner slides along the diagonal, so the pointer and the corner stay together. */
  const anchorBound = (_: Konva.Vector2d, to: Konva.Vector2d, e: MouseEvent) => {
    const g = pull.current;
    const tr = trRef.current;
    if (!g || !tr) return to;
    g.evt = e;
    if (g.anchor === "rotater") {
      // the turn button is below the element, the library expects it above: mirror it through the middle
      const a = Konva.getAngle(tr.rotation()), w = tr.width() / 2, h = tr.height() / 2, o = tr.findOne(".top-left")!.getAbsolutePosition();
      const mx = o.x + w * Math.cos(a) - h * Math.sin(a), my = o.y + w * Math.sin(a) + h * Math.cos(a);
      return { x: 2 * mx - to.x, y: 2 * my - to.y };
    }
    if (!g.from || isFree(g)) return to;
    const t = Math.max(1, (to.x - g.from.x) * g.from.dx + (to.y - g.from.y) * g.from.dy);
    return { x: g.from.x + g.from.dx * t, y: g.from.y + g.from.dy * t };
  };

  /** Keeps the new box above the smallest size and lets its moving edges stick to the lines of other elements. */
  const boundBox = (old: Box & { rotation: number }, next: Box & { rotation: number }) => {
    const g = pull.current;
    if (!g || g.anchor === "rotater") return next;
    const centred = !!g.evt?.altKey;
    const even = isCorner(g.anchor) && !isFree(g);
    const one = g.els.size === 1 ? [...g.els.values()][0] : null;
    const min = one ? minSize(one) : { w: 10, h: 10 };
    const minW = Math.min(Math.max(6, min.w * zoom), one ? one.width * zoom : 10), minH = Math.min(Math.max(even || !one || one.type !== "shape" ? 6 : 1, min.h * zoom), one ? one.height * zoom : 10);
    let b = next;
    if (even) {
      const k = Math.max(1, minW / Math.max(0.01, b.width), minH / Math.max(0.01, b.height));
      if (k > 1) b = withSize(b, b.width * k, b.height * k, g.anchor, centred);
    } else if (b.width < minW || b.height < minH) b = withSize(b, Math.max(minW, b.width), Math.max(minH, b.height), g.anchor, centred);

    const found: Guide[] = [];
    if (Math.abs(b.rotation) < 0.0005 && !centred && !g.evt?.ctrlKey && !g.evt?.metaKey) {
      const side = (edges: { v?: number; h?: number }) => ({
        v: edges.v == null ? null : nearest([edges.v], g.lines.v.map((x) => ox + x * zoom), SNAP),
        h: edges.h == null ? null : nearest([edges.h], g.lines.h.map((y) => oy + y * zoom), SNAP),
      });
      const L = g.anchor.includes("left"), R = g.anchor.includes("right"), T = g.anchor.includes("top"), B = g.anchor.includes("bottom");
      let { v, h } = side({ v: L ? b.x : R ? b.x + b.width : undefined, h: T ? b.y : B ? b.y + b.height : undefined });
      let w = b.width + (v ? (L ? -v.d : v.d) : 0), hh = b.height + (h ? (T ? -h.d : h.d) : 0);
      if (even) {
        // in proportion only one edge can stick: the closer one
        if (v && h && Math.abs(h.d) < Math.abs(v.d)) v = null;
        else if (v) h = null;
        if (v) hh = w / g.ratio;
        else if (h) w = hh * g.ratio;
      }
      if ((v || h) && w >= minW && hh >= minH) {
        b = withSize(b, w, hh, g.anchor, false);
        if (v) found.push({ orientation: "V", pos: r2((v.at - ox) / zoom) });
        if (h) found.push({ orientation: "H", pos: r2((h.at - oy) / zoom) });
      }
    }
    useEditor.getState().setGuides(found);
    return b.width > 0 && b.height > 0 ? b : old;
  };

  /** Turns the stretch into real sizes on every move, so text, borders and photos look right while pulling too. */
  const onTransform = (e: Konva.KonvaEventObject<Event>) => {
    const g = pull.current;
    const tr = trRef.current!;
    const list = tr.nodes();
    if (!g || e.target !== list[0]) return; // called once per element: do all of them together
    g.moved = true;
    const turning = g.anchor === "rotater";
    const patches = new Map<string, Partial<DesignElement>>();
    let sum: { w: number; h: number } | null = null;
    for (const n of list) {
      const node = n as Konva.Group;
      const el = g.els.get(node.id());
      const area = node.findOne<Konva.Rect>(".area");
      if (!el || !area) continue;
      const at = { x: r2(node.x()), y: r2(node.y()), rotation: turnOf(node.rotation()) };
      if (turning) {
        node.scale({ x: 1, y: 1 });
        patches.set(el.id, at);
        continue;
      }
      const w = area.width() * Math.abs(node.scaleX()), h = area.height() * Math.abs(node.scaleY());
      const drawn = el.type === "image" ? node.findOne<Konva.Image>(".photo")?.image() : null;
      const patch = resizePatch(el, w, h, g.anchor, { together: g.els.size > 1, free: isFree(g), img: drawn ? imageSize(drawn as HTMLImageElement) : null });
      // the drawn node gets its new size at once: the next move is measured from it
      node.scale({ x: 1, y: 1 });
      area.size({ width: patch.width ?? w, height: patch.height ?? h });
      patches.set(el.id, { ...patch, x: at.x, y: at.y });
      sum = { w: patch.width ?? w, h: patch.height ?? h };
    }
    const s = useEditor.getState();
    s.updateElements([...patches.keys()], (el) => patches.get(el.id) ?? {}, true);
    const pos = stageRef.current?.getPointerPosition();
    if (!pos) return;
    const deg = list.length === 1 ? list[0].rotation() : tr.rotation();
    const text = turning ? `${Math.round(turnOf(deg))}°` : list.length === 1 && sum ? `${Math.round(sum.w)} × ${Math.round(sum.h)}` : `${Math.round(tr.width() / zoom)} × ${Math.round(tr.height() / zoom)}`;
    s.setHud({ text, x: pos.x, y: pos.y });
  };
  const onTransformEnd = () => {
    const g = pull.current;
    pull.current = null;
    const s = useEditor.getState();
    s.setGuides([]);
    s.setHud(null);
    s.setGesture(null);
    if (g?.moved) s.commit();
    // the library leaves tiny rounding errors on the turned node (30° became 30.001°)
    for (const el of s.doc.pages[s.pageIndex]?.elements ?? []) if (s.selected.includes(el.id)) nodes.current.get(el.id)?.setAttrs({ x: el.x, y: el.y, rotation: el.rotation });
    trRef.current?.forceUpdate();
  };

  // a second finger on the screen starts a zoom: put back whatever the first one had moved
  stopGesture.current = () => {
    setMarquee(null);
    pan.current = null;
    if (move.current) {
      move.current.stopped = true;
      for (const id of selected) nodes.current.get(id)?.stopDrag();
      onDragEnd();
    }
    if (trRef.current?.isTransforming()) trRef.current.stopTransform();
  };

  const onSelect = useCallback((id: string, additive: boolean) => {
    const s = useEditor.getState();
    const els = live.current.page.elements;
    if (!additive && s.selected.includes(id)) return;
    // working inside a group: another part of the same group is picked on its own too
    const cur = s.selected.length === 1 ? els.find((e) => e.id === s.selected[0]) : undefined;
    const el = els.find((e) => e.id === id);
    if (!additive && cur?.groupId && cur.groupId === el?.groupId) return s.selectOnly(id);
    s.select([id], additive);
  }, []);

  /** A click (without moving) on something that was already selected goes one step deeper. */
  const onAgain = useCallback((id: string) => {
    const s = useEditor.getState();
    const el = live.current.page.elements.find((e) => e.id === id);
    if (!el) return;
    if (s.selected.length > 1) return el.groupId ? s.selectOnly(id) : s.select([id]);
    if (el.type === "text" && !el.locked) s.setEditingText(id);
  }, []);

  /** Double-click: edit text, move / zoom a photo inside its box or frame, fill an empty photo slot. */
  const onDouble = useCallback(
    (id: string) => {
      const el = live.current.page.elements.find((e) => e.id === id);
      if (!el || el.locked) return;
      const st = useEditor.getState();
      if (el.type === "text") {
        st.selectOnly(id);
        st.setEditingText(id);
      } else if (el.type === "image" && !el.lottie && !el.qr) {
        st.selectOnly(id);
        if (el.placeholder) {
          setReplaceTarget(id);
          openTab("uploads");
        } else st.setAdjustingImage(id);
      }
    },
    [openTab, setReplaceTarget],
  );

  const bg = page.background;
  const bgImg = useImage(bg.type === "image" ? bg.src : null);

  return (
    <>
      <Stage ref={stageRef} width={width} height={height} onContextMenu={onMenu} onMouseDown={onStageDown} onTouchStart={onStageDown} onMouseMove={onStageMove} onTouchMove={onStageMove} onMouseUp={onStageUp} onTouchEnd={onStageUp}>
        <Layer ref={contentRef}>
          <Rect name="page-paper" x={ox} y={oy} width={docW * zoom} height={docH * zoom} fill="#fff" shadowColor="rgba(20,16,60,0.18)" shadowBlur={24} shadowOffsetY={6} listening={false} />
          <Group x={ox} y={oy} scaleX={zoom} scaleY={zoom} clipX={0} clipY={0} clipWidth={docW} clipHeight={docH}>
            {bg.type === "image" ? (
              <>
                <Rect name="page-bg" width={docW} height={docH} fill="#ddd" />
                {bgImg && <KImage name="page-bg" image={bgImg} width={docW} height={docH} crop={cropFor(bgImg, docW, docH)} />}
                {bg.overlay && <Rect name="page-bg" width={docW} height={docH} fill={bg.overlay} />}
              </>
            ) : (
              <Rect name="page-bg" width={docW} height={docH} {...fillProps(bg, docW, docH)} />
            )}
            {page.elements.map((el) => (
              <ElementNode key={el.id} el={el} hiddenForEdit={el.id === editingTextId} register={register} onSelect={onSelect} onAgain={onAgain} onDouble={onDouble} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} fontsTick={fontsTick} />
            ))}
          </Group>
        </Layer>
        <Layer ref={uiRef} visible={!exporting}>
          {guides.map((g, i) =>
            g.orientation === "V" ? (
              <Line key={i} points={[ox + g.pos * zoom, 0, ox + g.pos * zoom, height]} stroke="#FF6B4A" strokeWidth={1} dash={[4, 4]} listening={false} />
            ) : (
              <Line key={i} points={[0, oy + g.pos * zoom, width, oy + g.pos * zoom]} stroke="#FF6B4A" strokeWidth={1} dash={[4, 4]} listening={false} />
            ),
          )}
          <Outlines page={page} ox={ox} oy={oy} zoom={zoom} />
          <Transformer
            ref={trRef}
            visible={!playing}
            rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
            rotationSnapTolerance={4}
            anchorFill="#fff"
            anchorStroke={BRAND}
            anchorStrokeWidth={1.25}
            anchorStyleFunc={styleAnchor}
            borderStroke={BRAND}
            borderStrokeWidth={1.5}
            rotateLineVisible={false}
            rotateAnchorOffset={ROTATE_GAP}
            rotateAnchorCursor="grab"
            keepRatio
            flipEnabled={false}
            ignoreStroke
            anchorDragBoundFunc={anchorBound}
            boundBoxFunc={boundBox}
            onTransformStart={onTransformStart}
            onTransform={onTransform}
            onTransformEnd={onTransformEnd}
          />
          {marquee && (
            <Rect
              x={Math.min(marquee.x0, marquee.x1)}
              y={Math.min(marquee.y0, marquee.y1)}
              width={Math.abs(marquee.x1 - marquee.x0)}
              height={Math.abs(marquee.y1 - marquee.y0)}
              fill="rgba(121,85,233,0.08)"
              stroke={BRAND}
              strokeWidth={1}
              listening={false}
            />
          )}
        </Layer>
      </Stage>
      <GestureLabel />
      {menu && <ContextMenu at={menu} onClose={closeMenu} />}
      {editingTextId && <InlineTextEditor key={editingTextId} id={editingTextId} ox={ox} oy={oy} zoom={zoom} />}
      {adjustingImageId && <ImageAdjuster id={adjustingImageId} ox={ox} oy={oy} zoom={zoom} />}
    </>
  );
}

/** 0…359.99 instead of the library's −180…180 */
const turnOf = (deg: number) => r2(((deg % 360) + 360) % 360) % 360;

/** Thin outline of what is under the mouse, and a dashed one around the group a single selected part belongs to. */
function Outlines({ page, ox, oy, zoom }: { page: DesignPage; ox: number; oy: number; zoom: number }) {
  const hoverId = useEditor((s) => s.hoverId);
  const selected = useEditor((s) => s.selected);
  const busy = useEditor((s) => !!s.gesture || s.playTime != null || !!s.adjustingImageId);
  if (busy) return null;
  const over = hoverId && !selected.includes(hoverId) ? page.elements.find((e) => e.id === hoverId) : undefined;
  const hovered = over?.groupId ? page.elements.filter((e) => e.groupId === over.groupId) : over ? [over] : [];
  const one = selected.length === 1 ? page.elements.find((e) => e.id === selected[0]) : undefined;
  const family = one?.groupId ? page.elements.filter((e) => e.groupId === one.groupId) : [];
  const frame = (els: DesignElement[], dash?: number[]) => {
    const turned = els.length === 1 ? els[0] : null;
    const b = turned ?? { ...boundsOf(els), rotation: 0 };
    return <Rect x={ox + b.x * zoom} y={oy + b.y * zoom} width={b.width * zoom} height={b.height * zoom} rotation={b.rotation} stroke={BRAND} strokeWidth={dash ? 1 : 1.5} opacity={dash ? 0.6 : 0.9} dash={dash} listening={false} />;
  };
  return (
    <>
      {hovered.length > 0 && !hovered.some((e) => selected.includes(e.id)) && frame(hovered)}
      {family.length > 1 && frame(family, [4, 4])}
    </>
  );
}

/** "320 × 200" or "45°" next to the pointer while resizing or turning. */
function GestureLabel() {
  const hud = useEditor((s) => s.hud);
  if (!hud) return null;
  return (
    <div className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-night px-2 py-1 text-[11px] font-semibold tabular-nums text-white shadow-lg" style={{ left: hud.x + 16, top: hud.y + 18 }}>
      {hud.text}
    </div>
  );
}

/* ---------------- element nodes ---------------- */

type NodeProps = {
  el: DesignElement;
  hiddenForEdit: boolean;
  fontsTick: number;
  register: (id: string, n: Konva.Group | null) => void;
  onSelect: (id: string, additive: boolean) => void;
  onAgain: (id: string) => void;
  onDouble: (id: string) => void;
  onDragStart: (id: string, evt: MouseEvent | TouchEvent) => void;
  onDragMove: (id: string, n: Konva.Group, evt: MouseEvent | TouchEvent) => void;
  onDragEnd: () => void;
};

/** The element's own box is its size for handles, snapping and selecting; shadows or long words don't make it bigger. */
const boxOnly = (g: Konva.Group) => {
  const area = g.findOne<Konva.Rect>(".area");
  if (area) g.getClientRect = (c) => area.getClientRect(c);
};
/** Thin lines and tiny things can be grabbed a little outside their edge. */
const easyHit = (ctx: Konva.Context, shape: Konva.Shape) => {
  const s = Math.abs(shape.getAbsoluteScale().x) || 1;
  const px = Math.max(0, (18 / s - shape.width()) / 2), py = Math.max(0, (18 / s - shape.height()) / 2);
  ctx.beginPath();
  ctx.rect(-px, -py, shape.width() + px * 2, shape.height() + py * 2);
  ctx.closePath();
  ctx.fillShape(shape);
};
/** was this element already the selection when the press began? */
let pressedAgain = false;

const ElementNode = memo(function ElementNode({ el, hiddenForEdit, register, onSelect, onAgain, onDouble, onDragStart, onDragMove, onDragEnd, fontsTick }: NodeProps) {
  const playTime = useEditor((s) => s.playTime);
  const anim = animState(el, playTime);
  const ref = useCallback(
    (n: Konva.Group | null) => {
      if (n) boxOnly(n);
      register(el.id, n);
    },
    [el.id, register],
  );
  if (el.hidden) return null;
  const { width: w, height: h } = el;
  const shadow = el.shadow ? { shadowColor: el.shadow.color, shadowBlur: el.shadow.blur, shadowOffsetX: el.shadow.offsetX, shadowOffsetY: el.shadow.offsetY, shadowForStrokeEnabled: false } : {};
  const stroke = el.stroke && el.stroke.width > 0 ? { stroke: el.stroke.color, strokeWidth: el.stroke.width } : {};
  /** own double-click detection: re-renders between two clicks defeat Konva's */
  const twice = () => {
    const now = Date.now();
    const yes = lastDown.id === el.id && now - lastDown.t < 400;
    lastDown.id = yes ? "" : el.id;
    lastDown.t = now;
    return yes;
  };

  return (
    <Group
      ref={ref}
      id={el.id}
      name="el"
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      opacity={el.opacity ?? 1}
      draggable={!el.locked && playTime == null}
      visible={!hiddenForEdit}
      onMouseDown={(e) => {
        if (e.evt.button !== 0) return;
        pressedAgain = false;
        if (el.locked) return; // chosen by a click; a drag draws a selection box instead
        e.cancelBubble = true;
        if (twice()) return onDouble(el.id);
        const more = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
        pressedAgain = !more && useEditor.getState().selected.includes(el.id);
        onSelect(el.id, more);
      }}
      onClick={(e) => {
        if (e.evt.button !== 0) return;
        if (el.locked) onSelect(el.id, e.evt.shiftKey);
        else if (pressedAgain) onAgain(el.id);
        pressedAgain = false;
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        if (twice()) return onDouble(el.id);
        if (useEditor.getState().selected.includes(el.id)) onAgain(el.id);
        else onSelect(el.id, false);
      }}
      onDragStart={(e) => onDragStart(el.id, e.evt)}
      onDragMove={(e) => onDragMove(el.id, e.target as Konva.Group, e.evt)}
      onDragEnd={onDragEnd}
      onMouseEnter={(e) => {
        const c = e.target.getStage()?.container();
        if (c) c.style.cursor = el.locked ? "default" : "move";
        if (!el.locked) useEditor.getState().setHover(el.id);
      }}
      onMouseLeave={(e) => {
        const c = e.target.getStage()?.container();
        if (c) c.style.cursor = "default";
        if (useEditor.getState().hoverId === el.id) useEditor.getState().setHover(null);
      }}
    >
      {/* hit area & transformer bounds */}
      <Rect name="area" width={w} height={h} fill="transparent" hitFunc={easyHit} />
      <Group x={w / 2 + anim.dx} y={h / 2 + anim.dy} offsetX={w / 2} offsetY={h / 2} scaleX={anim.scale} scaleY={anim.scale} rotation={anim.rotation} opacity={anim.opacity} listening={false}>
        <Group x={el.flipX ? w : 0} y={el.flipY ? h : 0} scaleX={el.flipX ? -1 : 1} scaleY={el.flipY ? -1 : 1}>
          {el.type === "text" && <TextBody el={el} fontsTick={fontsTick} />}
          {el.type === "shape" && <ShapeBody el={el} shadow={shadow} stroke={stroke} />}
          {el.type === "image" && (el.lottie ? <LottieBody el={el} shadow={shadow} /> : <ImageBody el={el} shadow={shadow} stroke={stroke} />)}
          {el.type === "icon" && <IconBody el={el} shadow={shadow} />}
        </Group>
      </Group>
    </Group>
  );
});

type Extra = Record<string, unknown>;

function TextBody({ el, fontsTick }: { el: TextElement; fontsTick: number }) {
  const curved = isCurved(el);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const arc = useMemo(() => (curved ? curvedText(el) : null), [el, curved, fontsTick]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const size = useMemo(() => (arc ? arc.size : el.autoFit ? fitText(el) : el.fontSize), [el, arc, fontsTick]);
  const blockH = useMemo(() => (!el.background ? 0 : curved ? el.height : textBlockHeight(el, size)), [el, size, curved, fontsTick]);
  const y0 = curved ? 0 : el.verticalAlign === "middle" ? (el.height - blockH) / 2 : el.verticalAlign === "bottom" ? el.height - blockH : 0;
  const layers = textLayers(el, size);
  return (
    <>
      {el.background && <Rect x={-el.background.padding} y={y0 - el.background.padding} width={el.width + el.background.padding * 2} height={blockH + el.background.padding * 2} cornerRadius={el.background.radius} fill={el.background.color} />}
      {layers.map((l, i) => {
        const shadow = l.shadow ? { shadowColor: l.shadow.color, shadowBlur: l.shadow.blur, shadowOffsetX: l.shadow.offsetX, shadowOffsetY: l.shadow.offsetY, shadowForStrokeEnabled: !l.fill } : {};
        if (arc) return <CurvedLayer key={`${fontsTick}-${i}`} el={el} arc={arc} layer={l} shadow={shadow} />;
        return (
          <Text
            key={`${fontsTick}-${i}`}
            x={l.dx}
            y={l.dy}
            opacity={l.opacity}
            text={shownText(el)}
            width={el.width}
            height={el.height}
            fontFamily={fontStack(el.fontFamily)}
            fontSize={size}
            fontStyle={fontStyle(el)}
            textDecoration={el.underline ? "underline" : ""}
            align={el.align}
            verticalAlign={el.verticalAlign}
            lineHeight={el.lineHeight}
            letterSpacing={el.letterSpacing}
            wrap="word"
            fillEnabled={!!l.fill} // without a fill, Konva would paint the text black
            {...(l.fill ? fillProps(l.fill, el.width, el.height) : {})}
            {...shadow}
            {...(l.stroke ? { stroke: l.stroke.color, strokeWidth: l.stroke.width, lineJoin: "round" as const } : {})}
            fillAfterStrokeEnabled
          />
        );
      })}
    </>
  );
}

/** One layer of curved text: every letter is drawn at its own place and angle on the circle. */
function CurvedLayer({ el, arc, layer, shadow }: { el: TextElement; arc: ReturnType<typeof curvedText>; layer: TextLayer; shadow: Extra }) {
  const { width: w, height: h } = el;
  const draw = (ctx: Konva.Context) => {
    ctx.setAttr("font", `${fontStyle(el)} ${arc.size}px ${fontStack(el.fontFamily)}`);
    ctx.setAttr("textAlign", "center");
    ctx.setAttr("textBaseline", "alphabetic");
    ctx.setAttr("lineJoin", "round");
    // all outlines first, then all insides, so an outline never covers the letter next to it
    for (const part of ["stroke", "fill"] as const) {
      if (part === "stroke" ? !layer.stroke : !layer.fill) continue;
      for (const g of arc.letters) {
        if (!g.ch.trim()) continue;
        const x = w / 2 + g.x, y = h / 2 + g.y;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(g.angle);
        if (part === "stroke") {
          ctx.setAttr("strokeStyle", layer.stroke!.color);
          ctx.setAttr("lineWidth", layer.stroke!.width);
          ctx.strokeText(g.ch, 0, arc.size * BASELINE);
        } else {
          ctx.setAttr("fillStyle", colorAt(layer.fill!, x, y, w, h));
          ctx.fillText(g.ch, 0, arc.size * BASELINE);
        }
        ctx.restore();
      }
    }
  };
  const at = { x: layer.dx, y: layer.dy, opacity: layer.opacity };
  return (
    <>
      {/* the shadow is drawn on its own first, so a letter's shadow never falls on the letter before it */}
      {shadow.shadowColor ? <Shape {...at} {...shadow} sceneFunc={draw} /> : null}
      <Shape {...at} sceneFunc={draw} />
    </>
  );
}

function ShapeBody({ el, shadow, stroke }: { el: ShapeElement; shadow: Extra; stroke: Extra }) {
  const { width: w, height: h } = el;
  const fill = fillProps(el.fill, w, h);
  const common = { ...fill, ...shadow, ...stroke };
  switch (el.shape) {
    case "rect":
    case "line":
      return <Rect width={w} height={h} cornerRadius={Math.min(el.cornerRadius, w / 2, h / 2)} {...common} />;
    case "ellipse":
    case "blob":
      return <Ellipse x={w / 2} y={h / 2} radiusX={w / 2} radiusY={h / 2} {...common} />;
    case "ring": {
      const sw = Math.min(w, h) * 0.12;
      const solid = el.fill.type === "solid" ? el.fill.color : el.fill.stops[0].color;
      return <Ellipse x={w / 2} y={h / 2} radiusX={w * 0.44} radiusY={h * 0.44} stroke={solid} strokeWidth={sw} {...shadow} />;
    }
    case "triangle":
      return <Line points={[w / 2, 0, w, h, 0, h]} closed {...common} />;
    case "arrow":
      return <Line points={[0, h * 0.35, w * 0.65, h * 0.35, w * 0.65, 0, w, h / 2, w * 0.65, h, w * 0.65, h * 0.65, 0, h * 0.65]} closed {...common} />;
    case "star":
    case "polygon": {
      const n = el.shape === "star" ? (el.points ?? 5) : (el.sides ?? 6);
      const count = el.shape === "star" ? n * 2 : n;
      const pts: number[] = [];
      for (let i = 0; i < count; i++) {
        const r = el.shape === "star" && i % 2 ? (el.innerRatio ?? 0.45) : 1;
        const a = -Math.PI / 2 + (i * Math.PI * 2) / count;
        pts.push(w / 2 + (Math.cos(a) * r * w) / 2, h / 2 + (Math.sin(a) * r * h) / 2);
      }
      return <Line points={pts} closed {...common} />;
    }
    case "path": {
      const box = el.pathBox ?? 100;
      return <Path data={el.path ?? ""} scaleX={w / box} scaleY={h / box} {...fillProps(el.fill, box, box)} {...shadow} />;
    }
  }
}

/** Animated (Lottie) sticker: draws the frame for the editor's play time, or loops on the wall clock while editing. */
function LottieBody({ el, shadow }: { el: ImageElement; shadow: Extra }) {
  const poster = useImage(el.src);
  const ref = useRef<Konva.Image>(null);
  const [player, setPlayer] = useState<LottiePlayer | null>(null);
  const playTime = useEditor((s) => s.playTime);
  const spec = el.lottie;
  const specKey = JSON.stringify(spec ?? {});
  useEffect(() => {
    let alive = true;
    let made: LottiePlayer | null = null;
    createPlayer(JSON.parse(specKey), 512)
      .then((p) => {
        if (!alive) return p?.destroy();
        made = p;
        setPlayer(p);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      made?.destroy();
      setPlayer(null);
    };
  }, [specKey]);
  useEffect(() => {
    if (!player) return;
    if (playTime != null) {
      player.draw(playTime);
      ref.current?.getLayer()?.draw(); // synchronous, so video export captures this frame
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      // paused while something is being dragged, so moving things stays smooth on phones
      if (now - last > 33 && !useEditor.getState().gesture) {
        last = now;
        player.draw(now);
        ref.current?.getLayer()?.batchDraw();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [player, playTime]);
  const image = player?.canvas ?? poster;
  return image ? <KImage ref={ref} image={image} width={el.width} height={el.height} {...shadow} /> : <Rect width={el.width} height={el.height} name="loading" fill="#e4e2ee" opacity={0.4} />;
}

function ImageBody({ el, shadow, stroke }: { el: ImageElement; shadow: Extra; stroke: Extra }) {
  const raw = useImage(el.src);
  // while a slider moves, work on a small copy; the full-size one follows when it rests
  const look = JSON.stringify(el.filters ?? {});
  const [settled, setSettled] = useState(look);
  useEffect(() => {
    if (look === settled) return;
    const t = setTimeout(() => setSettled(look), 180);
    return () => clearTimeout(t);
  }, [look, settled]);
  const img = useMemo(() => {
    const base = raw && el.tint ? tintImage(raw, el.tint) : raw;
    return base && filterImage(base, JSON.parse(look), look === settled ? Infinity : 700);
  }, [raw, el.tint, look, settled]);
  const ref = useRef<Konva.Image>(null);
  const { width: w, height: h } = el;
  const blur = el.filters?.blur ?? 0;
  useEffect(() => {
    const n = ref.current;
    if (!n || !img) return;
    if (blur) {
      n.cache({ pixelRatio: 1 });
      n.filters([Konva.Filters.Blur]);
      n.blurRadius(blur);
    } else {
      n.clearCache();
      n.filters([]);
    }
    n.getLayer()?.batchDraw();
  }, [img, blur, w, h, el.crop]);
  const r = Math.min(el.cornerRadius ?? 0, w / 2, h / 2);
  // photo frame: cut to the frame's shape (circle, heart, arch…) instead of the rounded box
  const framed = useMemo(() => framePath(el.frame, w, h), [el.frame, w, h]);
  const clip = useMemo(() => (framed ? new Path2D(framed) : null), [framed]);
  return (
    <>
      {shadow.shadowColor ? (framed ? <Path data={framed} fill="#000" {...shadow} /> : <Rect width={w} height={h} cornerRadius={r} fill="#000" {...shadow} />) : null}
      <Group clipFunc={clip ? () => [clip] : r > 0 ? (ctx) => { ctx.beginPath(); ctx.roundRect(0, 0, w, h, r); ctx.closePath(); } : undefined}>
        {img ? <KImage ref={ref} name="photo" image={img} width={w} height={h} crop={cropFor(img, w, h, el.crop)} /> : <Rect name="loading" width={w} height={h} fill="#e4e2ee" />}
      </Group>
      {stroke.stroke ? (framed ? <Path data={framed} {...stroke} lineJoin="round" /> : <Rect width={w} height={h} cornerRadius={r} {...stroke} />) : null}
    </>
  );
}

function IconBody({ el, shadow }: { el: IconElement; shadow: Extra }) {
  const img = useImage(iconUrl(el.icon, el.color));
  if (!img) return <Rect name="loading" width={el.width} height={el.height} fill={el.color} opacity={0.15} cornerRadius={8} />;
  return <KImage image={img} width={el.width} height={el.height} {...shadow} />;
}

/* ---------------- inline text editing ---------------- */

/**
 * Move / zoom a photo inside its box (its frame shape stays put): drag to move, scroll or the slider to zoom.
 * Works on the element's crop, so downloads and previews match exactly.
 */
function ImageAdjuster({ id, ox, oy, zoom }: { id: string; ox: number; oy: number; zoom: number }) {
  const el = useEditor((s) => s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === id)) as ImageElement | undefined;
  const img = useImage(el?.src);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const commitTimer = useRef<number | null>(null);
  const finish = useCallback(() => {
    const s = useEditor.getState();
    s.commit();
    s.setAdjustingImage(null);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => (e.key === "Escape" || e.key === "Enter") && finish();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [finish]);
  if (!el || el.type !== "image" || !img) return null;
  const { w: iw, h: ih } = imageSize(img);
  // the "cover" crop at zoom 1, in fractions of the picture
  const cover = coverCrop(iw, ih, el.width / el.height);
  const { width: bw, height: bh } = cover;
  const c = el.crop ?? cover;
  const z = bw / c.width;
  const fx = c.x + c.width / 2, fy = c.y + c.height / 2;
  const setCrop = (nz: number, nfx: number, nfy: number) => {
    const zz = Math.max(1, Math.min(5, nz));
    const w = bw / zz, h = bh / zz;
    const crop = { x: Math.max(0, Math.min(1 - w, nfx - w / 2)), y: Math.max(0, Math.min(1 - h, nfy - h / 2)), width: w, height: h };
    useEditor.getState().updateElements([el.id], { crop }, true);
  };
  const soonCommit = () => {
    if (commitTimer.current) clearTimeout(commitTimer.current);
    commitTimer.current = window.setTimeout(() => useEditor.getState().commit(), 400);
  };
  const W = el.width * zoom, H = el.height * zoom;
  return (
    <>
      {/* click anywhere else to finish */}
      <div style={{ position: "absolute", inset: 0, zIndex: 5 }} onPointerDown={finish} />
      <div
        role="application"
        aria-label="Move the photo inside its frame"
        style={{ position: "absolute", left: ox + el.x * zoom, top: oy + el.y * zoom, width: W, height: H, transform: `rotate(${el.rotation}deg)`, transformOrigin: "0 0", zIndex: 6, cursor: "move", touchAction: "none" }}
        className="rounded-sm outline-2 outline-dashed outline-brand"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, cx: fx, cy: fy };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          // dragging right shows more of the left side of the photo
          setCrop(z, d.cx - ((e.clientX - d.x) / W) * c.width, d.cy - ((e.clientY - d.y) / H) * c.height);
        }}
        onPointerUp={() => {
          drag.current = null;
          useEditor.getState().commit();
        }}
        onWheel={(e) => {
          e.stopPropagation();
          setCrop(z * (e.deltaY > 0 ? 0.94 : 1.06), fx, fy);
          soonCommit();
        }}
      />
      <div
        style={{ position: "absolute", left: Math.max(4, ox + el.x * zoom), top: oy + (el.y + el.height) * zoom + 10, zIndex: 7, maxWidth: "calc(100% - 8px)" }}
        className="flex items-center gap-2 rounded-xl border border-line bg-white/95 px-2.5 py-1.5 text-xs shadow-lg"
      >
        <span className="font-semibold text-muted">Zoom</span>
        <input type="range" aria-label="Zoom the photo" min={1} max={5} step={0.01} value={z} onChange={(e) => setCrop(Number(e.target.value), fx, fy)} onPointerUp={() => useEditor.getState().commit()} className="w-28 accent-[#7955E9]" />
        <button type="button" onClick={finish} className="rounded-lg bg-brand px-2.5 py-1 font-semibold text-white">Done</button>
      </div>
    </>
  );
}

/** Typing right on the page. Every letter is in the design at once; the box grows and shrinks with the text. */
function InlineTextEditor({ id, ox, oy, zoom }: { id: string; ox: number; oy: number; zoom: number }) {
  const el = useEditor((s) => s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === id)) as TextElement | undefined;
  const ref = useRef<HTMLTextAreaElement>(null);
  const typing = useTyping(id);
  const [value, setValue] = useState(el?.text ?? "");
  const [high, setHigh] = useState(0);
  const write = (t: string) => {
    setValue(t);
    typing.write(t);
  };
  const hindi = useHindiTyping(ref, write);
  const closed = useRef(false);
  /** clicking the canvas closes this box before the browser sends "blur", so this also runs when it goes away */
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    const s = useEditor.getState();
    const cur = s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === id);
    // nothing left to read: take the empty box away
    if (cur?.type === "text" && !cur.text.trim()) {
      s.commitDoc((d) => ({ ...d, pages: d.pages.map((p) => ({ ...p, elements: p.elements.filter((e) => e.id !== id) })) }));
      if (s.selected.includes(id)) s.select(s.selected.filter((x) => x !== id));
    } else s.commit();
  };
  useEffect(() => {
    closed.current = false; // React runs effects twice while developing
    ref.current?.focus({ preventScroll: true });
    ref.current?.select();
    return close;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const size = !el ? 0 : el.autoFit ? fitText({ ...el, text: value }) : el.fontSize;
  // as high as its lines
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.style.height = "0px";
    const h = t.scrollHeight;
    t.style.height = `${h}px`;
    setHigh(h);
  }, [value, size, zoom, el?.width, el?.fontFamily, el?.fontWeight, el?.lineHeight, el?.letterSpacing, el?.italic, el?.uppercase]);
  if (!el || el.type !== "text") return null;
  const finish = () => {
    close();
    useEditor.getState().setEditingText(null);
  };
  const color = el.fill.type === "solid" ? el.fill.color : el.fill.stops[0].color;
  const h = el.height * zoom;
  const top = isCurved(el) ? 0 : (h - high) * (el.verticalAlign === "middle" ? 0.5 : el.verticalAlign === "bottom" ? 1 : 0);
  const low = boundsOf([el]);
  return (
    <>
      <div style={{ position: "absolute", left: ox + el.x * zoom, top: oy + el.y * zoom, width: el.width * zoom, height: h, transform: `rotate(${el.rotation}deg)`, transformOrigin: "0 0", zIndex: 5, pointerEvents: "none" }}>
        {el.background && !isCurved(el) && (
          <span style={{ position: "absolute", left: -el.background.padding * zoom, right: -el.background.padding * zoom, top: top - el.background.padding * zoom, height: high + el.background.padding * 2 * zoom, background: el.background.color, borderRadius: el.background.radius * zoom, opacity: el.opacity ?? 1 }} />
        )}
        <span style={{ position: "absolute", inset: 0, outline: "2px solid #7955E9" }} />
        <textarea
          ref={ref}
          value={value}
          rows={1}
          aria-label="Edit text"
          spellCheck={false}
          onChange={(e) => write(e.target.value)}
          onInput={hindi.onInput}
          onBlur={finish}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) finish();
          }}
          style={{
            position: "absolute",
            left: 0,
            top,
            width: "100%",
            pointerEvents: "auto",
            fontFamily: fontStack(el.fontFamily),
            fontSize: size * zoom,
            fontWeight: el.fontWeight,
            fontStyle: el.italic ? "italic" : "normal",
            textDecoration: el.underline ? "underline" : "none",
            lineHeight: el.lineHeight,
            letterSpacing: el.letterSpacing * zoom,
            wordSpacing: 0,
            textAlign: el.align,
            textTransform: el.uppercase ? "uppercase" : "none",
            opacity: el.opacity ?? 1,
            color,
            caretColor: color,
            background: "transparent",
            outline: "none",
            border: "none",
            padding: 0,
            margin: 0,
            resize: "none",
            overflow: "hidden",
          }}
        />
      </div>
      {/* Hindi typing switch and suggestions, just below the text (the toolbar is above it) */}
      <div
        style={{ position: "absolute", left: Math.max(4, ox + low.x * zoom), top: oy + (low.y + low.height) * zoom + 10, zIndex: 6, maxWidth: "calc(100% - 8px)" }}
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white/95 p-1 shadow-lg"
      >
        <HindiToggle />
        <HindiSuggestions current={hindi.current} pick={hindi.pick} />
      </div>
    </>
  );
}
