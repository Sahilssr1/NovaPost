"use client";
import Konva from "konva";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Ellipse, Group, Image as KImage, Layer, Line, Path, Rect, Shape, Stage, Text, Transformer } from "react-konva";
import type { DesignElement, DesignPage, IconElement, ImageElement, ShapeElement, TextElement } from "@/lib/design/types";
import { useEditor, type Guide } from "./store";
import { HindiSuggestions, HindiToggle, useHindiTyping } from "./hindi";
import { animState, cropFor, curvedText, fillProps, filterImage, fitText, fontStack, fontStyle, iconUrl, imageSize, setImageCap, textBlockHeight, tintImage, useImage, withCurveBox } from "./render-utils";
import { BASELINE, colorAt, isCurved, shownText, textLayers, type TextLayer } from "@/lib/design/text-effects";
import { createPlayer, type LottiePlayer } from "./lottie";
import { framePath } from "@/lib/design/frames";

Konva.pixelRatio = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;

/** Shared handles for exporters (the stage lives inside this component). */
export const editorRuntime = {
  stage: null as Konva.Stage | null,
  contentLayer: null as Konva.Layer | null,
  uiLayer: null as Konva.Layer | null,
  /** page origin in stage coordinates */
  origin: { x: 0, y: 0 },
};

const PAD = 48;
const lastDown = { id: "", t: 0 };
const SNAP = 6;

export function Canvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600 });
  const doc = useEditor((s) => s.doc);
  setImageCap(Math.max(doc.width, doc.height));
  const pageIndex = useEditor((s) => s.pageIndex);
  const zoom = useEditor((s) => s.zoom);
  const setFitZoom = useEditor((s) => s.setFitZoom);
  const page = doc.pages[pageIndex];

  // container size → fit zoom
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setBox({ w, h });
      const fit = Math.max(0.05, Math.min((w - PAD * 2) / doc.width, (h - PAD * 2) / doc.height, 2));
      setFitZoom(fit);
      if (first) {
        useEditor.getState().setZoom(fit);
        first = false;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc.width, doc.height, setFitZoom]);

  // ctrl/cmd + wheel zoom
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const s = useEditor.getState();
      s.setZoom(s.zoom * (e.deltaY > 0 ? 0.92 : 1.08));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const pw = doc.width * zoom;
  const ph = doc.height * zoom;
  const stageW = Math.max(box.w, pw + PAD * 2);
  const stageH = Math.max(box.h, ph + PAD * 2);
  const ox = Math.round((stageW - pw) / 2);
  const oy = Math.round((stageH - ph) / 2);
  editorRuntime.origin = { x: ox, y: oy };

  return (
    <div ref={wrapRef} className="relative size-full overflow-auto bg-[#eceaf3]" data-editor-canvas>
      {page && <StageView page={page} width={stageW} height={stageH} ox={ox} oy={oy} zoom={zoom} docW={doc.width} docH={doc.height} />}
    </div>
  );
}

function StageView({ page, width, height, ox, oy, zoom, docW, docH }: { page: DesignPage; width: number; height: number; ox: number; oy: number; zoom: number; docW: number; docH: number }) {
  const stageRef = useRef<Konva.Stage>(null);
  const contentRef = useRef<Konva.Layer>(null);
  const uiRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const pageGroupRef = useRef<Konva.Group>(null);
  const selected = useEditor((s) => s.selected);
  const guides = useEditor((s) => s.guides);
  const editingTextId = useEditor((s) => s.editingTextId);
  const adjustingImageId = useEditor((s) => s.adjustingImageId);
  const exporting = useEditor((s) => s.exporting);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [fontsTick, setFontsTick] = useState(0);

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

  // attach transformer
  const selKey = selected.join(",");
  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const els = page.elements;
    const nodes = selected
      .filter((id) => id !== editingTextId)
      .map((id) => stage.findOne<Konva.Group>(`#${CSS.escape(id)}`))
      .filter((n): n is Konva.Group => !!n);
    tr.nodes(nodes);
    const one = selected.length === 1 ? els.find((e) => e.id === selected[0]) : undefined;
    const locked = selected.some((id) => els.find((e) => e.id === id)?.locked);
    tr.resizeEnabled(!locked);
    tr.rotateEnabled(!locked);
    tr.enabledAnchors(
      one?.type === "text" && isCurved(one)
        ? ["top-left", "top-right", "bottom-left", "bottom-right"]
        : one?.type === "text"
        ? ["top-left", "top-right", "bottom-left", "bottom-right", "middle-left", "middle-right"]
        : ["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"],
    );
    tr.keepRatio(one?.type === "icon" || one?.type === "image" || one?.type === "text" || selected.length > 1);
    tr.getLayer()?.batchDraw();
  }, [selKey, page, editingTextId, selected, fontsTick]);

  /* ---- selection ---- */
  const onStageDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const target = e.target;
    const isEmpty = target === target.getStage() || target.name() === "page-bg";
    if (!isEmpty) return;
    const s = useEditor.getState();
    if (s.editingTextId) s.setEditingText(null);
    const shift = "shiftKey" in e.evt && e.evt.shiftKey;
    if (!shift) s.select([]);
    const pos = stageRef.current!.getPointerPosition();
    if (pos) setMarquee({ x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y });
  };
  const onStageMove = () => {
    if (!marquee) return;
    const pos = stageRef.current!.getPointerPosition();
    if (pos) setMarquee({ ...marquee, x1: pos.x, y1: pos.y });
  };
  const onStageUp = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (!marquee) return;
    const r = { x: Math.min(marquee.x0, marquee.x1), y: Math.min(marquee.y0, marquee.y1), width: Math.abs(marquee.x1 - marquee.x0), height: Math.abs(marquee.y1 - marquee.y0) };
    setMarquee(null);
    if (r.width < 4 && r.height < 4) return;
    const stage = stageRef.current!;
    const ids = page.elements
      .filter((el) => !el.hidden)
      .filter((el) => {
        const n = stage.findOne(`#${CSS.escape(el.id)}`);
        return n && Konva.Util.haveIntersection(r, n.getClientRect());
      })
      .map((el) => el.id);
    const shift = "shiftKey" in e.evt && e.evt.shiftKey;
    useEditor.getState().select(shift ? [...useEditor.getState().selected, ...ids] : ids);
  };

  /* ---- snapping ---- */
  const onDragMove = useCallback(
    (node: Konva.Group) => {
      const s = useEditor.getState();
      if (s.selected.length > 1) return;
      const pg = pageGroupRef.current!;
      const box = node.getClientRect({ relativeTo: pg });
      const targetsV = [0, docW / 2, docW];
      const targetsH = [0, docH / 2, docH];
      for (const el of page.elements) {
        if (el.id === node.id() || el.hidden) continue;
        const n = pg.findOne(`#${CSS.escape(el.id)}`);
        if (!n) continue;
        const b = n.getClientRect({ relativeTo: pg });
        targetsV.push(b.x, b.x + b.width / 2, b.x + b.width);
        targetsH.push(b.y, b.y + b.height / 2, b.y + b.height);
      }
      const thr = SNAP / zoom;
      const found: Guide[] = [];
      const snap = (edges: number[], targets: number[]) => {
        let best: { d: number; t: number } | null = null;
        for (const e of edges) for (const t of targets) {
          const d = t - e;
          if (Math.abs(d) < thr && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
        }
        return best;
      };
      const v = snap([box.x, box.x + box.width / 2, box.x + box.width], targetsV);
      const h = snap([box.y, box.y + box.height / 2, box.y + box.height], targetsH);
      if (v) {
        node.x(node.x() + v.d);
        found.push({ orientation: "V", pos: v.t });
      }
      if (h) {
        node.y(node.y() + h.d);
        found.push({ orientation: "H", pos: h.t });
      }
      s.setGuides(found);
    },
    [page.elements, docW, docH, zoom],
  );

  const onDragEnd = useCallback(() => {
    const s = useEditor.getState();
    s.setGuides([]);
    const stage = stageRef.current!;
    const ids = s.selected;
    const pos = new Map<string, { x: number; y: number }>();
    for (const id of ids) {
      const n = stage.findOne(`#${CSS.escape(id)}`);
      if (n) pos.set(id, { x: Math.round(n.x() * 10) / 10, y: Math.round(n.y() * 10) / 10 });
    }
    s.updateElements(ids, (el) => pos.get(el.id) ?? {});
  }, []);

  const onTransformEnd = useCallback(() => {
    const s = useEditor.getState();
    const tr = trRef.current!;
    const anchor = tr.getActiveAnchor() ?? "";
    const corner = /^(top|bottom)-(left|right)$/.test(anchor);
    const patches = new Map<string, Partial<DesignElement>>();
    for (const node of tr.nodes()) {
      const el = page.elements.find((e) => e.id === node.id());
      if (!el) continue;
      const sx = Math.abs(node.scaleX());
      const sy = Math.abs(node.scaleY());
      node.scaleX(1);
      node.scaleY(1);
      const patch: Record<string, unknown> = { x: node.x(), y: node.y(), rotation: Math.round(node.rotation() * 100) / 100, width: Math.max(4, el.width * sx), height: Math.max(4, el.height * sy) };
      if (el.type === "text") {
        if (corner || s.selected.length > 1) {
          patch.fontSize = Math.max(4, Math.round(el.fontSize * sy * 10) / 10);
          patch.letterSpacing = el.letterSpacing * sy;
        } else {
          // side handles reflow text: grow the box height if the text no longer fits
          const w = el.width * sx;
          const need = textBlockHeight({ ...el, width: w }, el.autoFit ? el.fontSize : el.fontSize);
          if (!el.autoFit) patch.height = Math.max(el.height, need);
          else patch.height = el.height;
        }
      }
      patches.set(el.id, patch as Partial<DesignElement>);
    }
    s.updateElements([...patches.keys()], (el) => patches.get(el.id) ?? {});
  }, [page.elements]);

  const onSelect = useCallback((id: string, additive: boolean) => {
    const s = useEditor.getState();
    if (!additive && s.selected.includes(id)) return;
    s.select([id], additive);
  }, []);

  const bg = page.background;
  const bgImg = useImage(bg.type === "image" ? bg.src : null);

  return (
    <>
      <Stage ref={stageRef} width={width} height={height} onMouseDown={onStageDown} onTouchStart={onStageDown} onMouseMove={onStageMove} onMouseUp={onStageUp} onTouchEnd={onStageUp}>
        <Layer ref={contentRef}>
          <Rect name="page-paper" x={ox} y={oy} width={docW * zoom} height={docH * zoom} fill="#fff" shadowColor="rgba(20,16,60,0.18)" shadowBlur={24} shadowOffsetY={6} listening={false} />
          <Group ref={pageGroupRef} x={ox} y={oy} scaleX={zoom} scaleY={zoom} clipX={0} clipY={0} clipWidth={docW} clipHeight={docH}>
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
              <ElementNode key={el.id} el={el} hiddenForEdit={el.id === editingTextId} onSelect={onSelect} onDragMove={onDragMove} onDragEnd={onDragEnd} onTransformEnd={onTransformEnd} fontsTick={fontsTick} />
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
          <Transformer
            ref={trRef}
            rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
            rotationSnapTolerance={4}
            anchorSize={9}
            anchorCornerRadius={5}
            anchorStroke="#7955E9"
            borderStroke="#7955E9"
            borderStrokeWidth={1.5}
            rotateAnchorOffset={28}
            ignoreStroke
            boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 6 || Math.abs(newBox.height) < 6 ? oldBox : newBox)}
            onTransformEnd={onTransformEnd}
          />
          {marquee && (
            <Rect
              x={Math.min(marquee.x0, marquee.x1)}
              y={Math.min(marquee.y0, marquee.y1)}
              width={Math.abs(marquee.x1 - marquee.x0)}
              height={Math.abs(marquee.y1 - marquee.y0)}
              fill="rgba(121,85,233,0.08)"
              stroke="#7955E9"
              strokeWidth={1}
              listening={false}
            />
          )}
        </Layer>
      </Stage>
      {editingTextId && <InlineTextEditor key={editingTextId} id={editingTextId} ox={ox} oy={oy} zoom={zoom} />}
      {adjustingImageId && <ImageAdjuster id={adjustingImageId} ox={ox} oy={oy} zoom={zoom} />}
    </>
  );
}

/* ---------------- element nodes ---------------- */

/** double-click: edit text, or move / zoom a photo inside its box or frame */
function onDouble(el: DesignElement) {
  if (el.locked) return;
  const st = useEditor.getState();
  if (el.type === "text") st.setEditingText(el.id);
  else if (el.type === "image" && !el.lottie && !el.qr && !el.placeholder) {
    st.select([el.id]);
    st.setAdjustingImage(el.id);
  }
}

type NodeProps = {
  el: DesignElement;
  hiddenForEdit: boolean;
  fontsTick: number;
  onSelect: (id: string, additive: boolean) => void;
  onDragMove: (n: Konva.Group) => void;
  onDragEnd: () => void;
  onTransformEnd: () => void;
};

const ElementNode = memo(function ElementNode({ el, hiddenForEdit, onSelect, onDragMove, onDragEnd, fontsTick }: NodeProps) {
  const playTime = useEditor((s) => s.playTime);
  const anim = animState(el, playTime);
  if (el.hidden) return null;
  const { width: w, height: h } = el;
  const shadow = el.shadow ? { shadowColor: el.shadow.color, shadowBlur: el.shadow.blur, shadowOffsetX: el.shadow.offsetX, shadowOffsetY: el.shadow.offsetY, shadowForStrokeEnabled: false } : {};
  const stroke = el.stroke && el.stroke.width > 0 ? { stroke: el.stroke.color, strokeWidth: el.stroke.width } : {};

  return (
    <Group
      id={el.id}
      name="el"
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      opacity={el.opacity ?? 1}
      draggable={!el.locked && playTime == null}
      visible={!hiddenForEdit}
      onMouseDown={(e) => {
        e.cancelBubble = true;
        // own double-click detection: re-renders between clicks defeat Konva's
        const now = Date.now();
        if (el.type === "text" && !el.locked && lastDown.id === el.id && now - lastDown.t < 400) {
          lastDown.id = "";
          useEditor.getState().setEditingText(el.id);
          return;
        }
        lastDown.id = el.id;
        lastDown.t = now;
        onSelect(el.id, e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect(el.id, false);
      }}
      onDblClick={() => onDouble(el)}
      onDblTap={() => onDouble(el)}
      onDragStart={(e) => {
        const s = useEditor.getState();
        if (!s.selected.includes(el.id)) s.select([el.id], e.evt.shiftKey);
      }}
      onDragMove={(e) => onDragMove(e.target as Konva.Group)}
      onDragEnd={onDragEnd}
      onMouseEnter={(e) => {
        const c = e.target.getStage()?.container();
        if (c) c.style.cursor = el.locked ? "default" : "move";
      }}
      onMouseLeave={(e) => {
        const c = e.target.getStage()?.container();
        if (c) c.style.cursor = "default";
      }}
    >
      {/* hit area & transformer bounds */}
      <Rect width={w} height={h} fill="transparent" />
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

/** Extra copies of the text (echo, glow…) don't make the selection box or snapping bigger. */
const noBounds = (n: Konva.Node | null) => {
  if (n) n.getClientRect = () => ({ x: 0, y: 0, width: 0, height: 0 });
};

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
            ref={i < layers.length - 1 ? noBounds : undefined}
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
      {shadow.shadowColor ? <Shape ref={noBounds} {...at} {...shadow} sceneFunc={draw} /> : null}
      <Shape ref={noBounds} {...at} sceneFunc={draw} />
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
      if (now - last > 33 && !Konva.isDragging()) {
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
  return image ? <KImage ref={ref} image={image} width={el.width} height={el.height} {...shadow} /> : <Rect width={el.width} height={el.height} fill="#e4e2ee" opacity={0.4} />;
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
        {img ? <KImage ref={ref} image={img} width={w} height={h} crop={cropFor(img, w, h, el.crop)} /> : <Rect width={w} height={h} fill="#e4e2ee" />}
      </Group>
      {stroke.stroke ? (framed ? <Path data={framed} {...stroke} lineJoin="round" /> : <Rect width={w} height={h} cornerRadius={r} {...stroke} />) : null}
    </>
  );
}

function IconBody({ el, shadow }: { el: IconElement; shadow: Extra }) {
  const img = useImage(iconUrl(el.icon, el.color));
  if (!img) return <Rect width={el.width} height={el.height} fill={el.color} opacity={0.15} cornerRadius={8} />;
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
  const boxR = el.width / el.height, imgR = iw / ih;
  // the "cover" crop at zoom 1, in fractions of the picture
  const bw = imgR > boxR ? boxR / imgR : 1;
  const bh = imgR > boxR ? 1 : imgR / boxR;
  const c = el.crop ?? { x: (1 - bw) / 2, y: (1 - bh) / 2, width: bw, height: bh };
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

function InlineTextEditor({ id, ox, oy, zoom }: { id: string; ox: number; oy: number; zoom: number }) {
  const el = useEditor((s) => s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === id)) as TextElement | undefined;
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(el?.text ?? "");
  const hindi = useHindiTyping(ref, setValue);
  // Clicking the canvas closes this box before the browser sends "blur", so the words are also saved when it closes.
  const typed = useRef(value);
  typed.current = value;
  const saved = useRef(false);
  const save = () => {
    if (saved.current) return;
    const s = useEditor.getState();
    const cur = s.doc.pages[s.pageIndex]?.elements.find((e) => e.id === id);
    if (cur?.type === "text" && typed.current !== cur.text) s.updateElements([id], withCurveBox(cur, { text: typed.current }));
  };
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
    return save;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!el || el.type !== "text") return null;
  const size = el.autoFit ? fitText({ ...el, text: value }) : el.fontSize;
  const finish = () => {
    save();
    saved.current = true;
    useEditor.getState().setEditingText(null);
  };
  const color = el.fill.type === "solid" ? el.fill.color : el.fill.stops[0].color;
  return (
    <>
    {/* Hindi typing switch + suggestions, just above the text being edited */}
    <div
      style={{ position: "absolute", left: Math.max(4, ox + el.x * zoom), top: Math.max(4, oy + el.y * zoom - 44), zIndex: 6, maxWidth: "calc(100% - 8px)" }}
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white/95 p-1 shadow-lg"
    >
      <HindiToggle />
      <HindiSuggestions current={hindi.current} pick={hindi.pick} />
    </div>
    <textarea
      ref={ref}
      value={value}
      aria-label="Edit text"
      onChange={(e) => setValue(e.target.value)}
      onInput={hindi.onInput}
      onBlur={finish}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) finish();
      }}
      style={{
        position: "absolute",
        left: ox + el.x * zoom,
        top: oy + el.y * zoom,
        width: el.width * zoom,
        minHeight: el.height * zoom,
        transform: `rotate(${el.rotation}deg)`,
        transformOrigin: "top left",
        fontFamily: fontStack(el.fontFamily),
        fontSize: size * zoom,
        fontWeight: el.fontWeight,
        fontStyle: el.italic ? "italic" : "normal",
        lineHeight: el.lineHeight,
        letterSpacing: el.letterSpacing * zoom,
        textAlign: el.align,
        textTransform: el.uppercase ? "uppercase" : "none",
        color,
        background: "rgba(255,255,255,0.08)",
        outline: "2px solid #7955E9",
        border: "none",
        padding: 0,
        margin: 0,
        resize: "none",
        overflow: "hidden",
        zIndex: 5,
      }}
    />
    </>
  );
}
