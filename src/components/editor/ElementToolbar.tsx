"use client";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlignCenter, AlignLeft, AlignRight, Blend, Bold, ChevronDown, ClipboardPaste, Copy, CopyPlus, Crop, Ellipsis, FlipHorizontal2, FlipVertical2, Group as GroupIcon, ImagePlus, Italic, Lock,
  Minus, Move, Pencil, Plus, Replace, SlidersHorizontal, SquareRoundCorner, Trash2, Underline, Ungroup, Unlock, Wallpaper, BringToFront, SendToBack,
} from "lucide-react";
import type { DesignElement, Fill, IconElement, ImageElement, ShapeElement, TextElement } from "@/lib/design/types";
import { isCurved } from "@/lib/design/text-effects";
import { LOTTIE_PACK } from "@/lib/design/lottie-pack";
import { isMulticolorIcon } from "@/lib/icon-sets";
import { cn } from "@/lib/client";
import { AlignButtons, LayerButtons, SpreadButtons, blockCount } from "./Arrange";
import { ColorInput, IconBtn, NumberInput, Popover, Row, Section, Slider, keepFocus } from "./controls";
import { FontList } from "./FontPicker";
import { boundsOf, turnPatch } from "./geometry";
import { flatColor, useImage } from "./render-utils";
import { recolourSticker } from "./lottie";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";
import { RemoveBgButton } from "./RemoveBg";
import { isBold, setFont, setSize, setText, shownSize, sizeStep, toggleBold } from "./text-actions";

const st = useEditor.getState;
const update = (els: DesignElement[], patch: Partial<DesignElement> | ((el: DesignElement) => Partial<DesignElement>), live?: boolean) => st().updateElements(els.map((e) => e.id), patch, live);

/**
 * The most used settings right on the selected element, so the side panel is only needed for the rest.
 * Computer: floats above the element. Phone: a bar at the bottom of the canvas that scrolls sideways.
 */
export function ElementToolbar({ wrapRef, ox, oy, zoom, box }: { wrapRef: React.RefObject<HTMLDivElement | null>; ox: number; oy: number; zoom: number; box: { w: number; h: number } }) {
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const selected = useEditor((s) => s.selected);
  const busy = useEditor((s) => s.playTime != null || s.exporting || !!s.adjustingImageId);
  const moving = useEditor((s) => !!s.gesture);
  const els = useMemo(() => page?.elements.filter((e) => selected.includes(e.id) && !e.hidden) ?? [], [page, selected]);
  const docked = box.w < 640;
  const bar = useRef<HTMLDivElement>(null);
  const [size, setSizeOf] = useState({ w: 0, h: 44 });
  const [scroll, setScroll] = useState({ left: 0, top: 0 });
  const shown = els.length > 0 && !busy;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || docked || !shown) return;
    const on = () => setScroll({ left: el.scrollLeft, top: el.scrollTop });
    on();
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, [wrapRef, docked, shown, zoom, ox, oy]);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => setSizeOf((s) => (s.w === el.offsetWidth && s.h === el.offsetHeight ? s : { w: el.offsetWidth, h: el.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, docked]);

  if (!shown) return null;
  const inside = <ToolbarContent els={els} docked={docked} />;
  if (docked)
    return (
      <div onMouseDown={keepFocus} role="toolbar" aria-label="Edit the selected element" className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-1 overflow-x-auto border-t border-line bg-white px-2 py-1.5 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.25)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {inside}
      </div>
    );

  const b = boundsOf(els);
  const left = ox + b.x * zoom - scroll.left, right = left + b.width * zoom;
  const top = oy + b.y * zoom - scroll.top, bottom = top + b.height * zoom;
  const M = 8;
  const above = top - size.h - 14;
  const below = bottom + 58; // leaves room for the round turn button
  const y = above >= M ? above : below + size.h <= box.h - M ? below : Math.min(Math.max(M, above), box.h - size.h - M);
  const x = Math.max(M, Math.min((left + right) / 2 - size.w / 2, box.w - size.w - M));
  const outside = right < 0 || bottom < 0 || left > box.w || top > box.h;
  return (
    <div
      ref={bar}
      onMouseDown={keepFocus}
      role="toolbar"
      aria-label="Edit the selected element"
      style={{ left: x, top: y, maxWidth: box.w - M * 2, visibility: size.w && !moving && !outside ? "visible" : "hidden" }}
      className="absolute z-20 flex w-max items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-white p-1 text-ink shadow-[0_8px_30px_-8px_rgba(16,24,40,0.35)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {inside}
    </div>
  );
}

const Rule = () => <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-line" />;
const word = "flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-ink/80 transition hover:bg-ink/5";

function ToolbarContent({ els, docked }: { els: DesignElement[]; docked: boolean }) {
  const { openProps } = useEditorCtx();
  const big = docked ? "size-10!" : undefined;
  if (els.every((e) => e.locked))
    return (
      <>
        <button type="button" className={word} onClick={() => update(els, { locked: false })}><Lock className="size-4 text-brand" /> Unlock</button>
        <Rule />
        <More docked={docked} />
      </>
    );
  const one = els.length === 1 ? els[0] : null;
  const texts = els.every((e) => e.type === "text") ? (els as TextElement[]) : null;
  const grouped = els.some((e) => e.groupId);
  const oneGroup = grouped && els.every((e) => e.groupId === els[0].groupId);
  return (
    <>
      {texts && <TextTools els={texts} big={big} />}
      {one?.type === "image" && <PhotoTools el={one} big={big} />}
      <Colours els={els} />
      {one && (one.type === "shape" || (one.type === "image" && !one.qr && !one.lottie)) && <EdgeTools el={one} big={big} />}
      {els.length > 1 && (
        <button type="button" className={word} onClick={() => (oneGroup ? st().ungroup() : st().group())}>
          {oneGroup ? <><Ungroup className="size-4" /> Ungroup</> : <><GroupIcon className="size-4" /> Group</>}
        </button>
      )}
      <Rule />
      <Popover label="Position" className={big} trigger={<Move className="size-4" />} panelClass="w-72">
        <Position els={els} />
      </Popover>
      <Popover label="Transparency" className={big} trigger={<Blend className="size-4" />}>
        <Opacity els={els} />
      </Popover>
      <IconBtn className={cn("shrink-0", big)} label="Duplicate (Ctrl+D)" onClick={() => st().duplicateSelected()}><CopyPlus className="size-4" /></IconBtn>
      <IconBtn className={cn("shrink-0 text-coral!", big)} label="Delete (Del)" onClick={() => st().removeSelected()}><Trash2 className="size-4" /></IconBtn>
      <More docked={docked} />
      {/* the side panel is hidden on phones and tablets */}
      <button type="button" className={cn(word, "lg:hidden")} onClick={openProps}><SlidersHorizontal className="size-4" /> All settings</button>
    </>
  );
}

/* ---------- text ---------- */

function TextTools({ els, big }: { els: TextElement[]; big?: string }) {
  const ids = els.map((e) => e.id);
  const first = els[0];
  const same = <K extends keyof TextElement>(k: K) => els.every((e) => e[k] === first[k]);
  const size = shownSize(first);
  const step = (dir: 1 | -1) => st().merging("text-size", () => setSize(els, (v) => sizeStep(v, dir)));
  const nextAlign = first.align === "left" ? "center" : first.align === "center" ? "right" : "left";
  const AlignIcon = first.align === "left" ? AlignLeft : first.align === "right" ? AlignRight : AlignCenter;
  return (
    <>
      <Popover
        label="Font"
        bare
        className="flex h-8 w-32 items-center shrink-0 justify-between gap-1 rounded-lg border border-line px-2 text-left text-[13px] hover:border-brand"
        panelClass="w-72"
        trigger={<><span className="min-w-0 flex-1 truncate" style={{ fontFamily: `"${first.fontFamily}"` }}>{same("fontFamily") ? first.fontFamily : "Mixed fonts"}</span><ChevronDown className="size-3.5 shrink-0 text-muted" /></>}
      >
        {(close) => <FontList value={first.fontFamily} onPick={(f, item) => { close(); void setFont(els, f, item); }} />}
      </Popover>
      <div className="flex shrink-0 items-center rounded-lg border border-line">
        <button type="button" aria-label="Smaller text" title="Smaller text" onClick={() => step(-1)} className="grid h-8 w-7 place-items-center rounded-l-lg hover:bg-ink/5"><Minus className="size-3.5" /></button>
        <NumberInput label="Font size" value={Math.round(size * 10) / 10} min={4} max={2000} onChange={(v) => setSize(els, v)} className="w-11 rounded-none! border-0! bg-transparent! [&_input]:px-0! [&_input]:py-1! [&_input]:text-center" />
        <button type="button" aria-label="Bigger text" title="Bigger text" onClick={() => step(1)} className="grid h-8 w-7 place-items-center rounded-r-lg hover:bg-ink/5"><Plus className="size-3.5" /></button>
      </div>
      <IconBtn className={cn("shrink-0", big)} label="Bold" active={els.every(isBold)} onClick={() => toggleBold(els)}><Bold className="size-4" /></IconBtn>
      <IconBtn className={cn("shrink-0", big)} label="Italic" active={els.every((e) => e.italic)} onClick={() => setText(ids, { italic: !els.every((e) => e.italic) })}><Italic className="size-4" /></IconBtn>
      <IconBtn className={cn("shrink-0", big)} label="Underline" active={els.every((e) => e.underline)} onClick={() => setText(ids, { underline: !els.every((e) => e.underline) })}><Underline className="size-4" /></IconBtn>
      {!els.every(isCurved) && <IconBtn className={cn("shrink-0", big)} label={`Text is ${first.align === "center" ? "centred" : `on the ${first.align}`}. Click to change`} onClick={() => setText(ids, { align: nextAlign })}><AlignIcon className="size-4" /></IconBtn>}
    </>
  );
}

/* ---------- colours ---------- */

const fillColours = (f: Fill) => (f.type === "solid" ? [f.color] : f.stops.map((s) => s.color));
const swapFill = (f: Fill, from: string, to: string): Fill => (f.type === "solid" ? (f.color === from ? { ...f, color: to } : f) : { ...f, stops: f.stops.map((s) => (s.color === from ? { ...s, color: to } : s)) });

/** Every colour used by the selected things, each once: changing one changes it everywhere in the selection. */
function coloursOf(els: DesignElement[]): string[] {
  const out = new Set<string>();
  for (const el of els) {
    if (el.type === "text" || el.type === "shape") fillColours(el.fill).forEach((c) => out.add(c));
    if (el.type === "text" && el.background) out.add(el.background.color);
    if (el.type === "icon" && !isMulticolorIcon(el.icon)) out.add(el.color);
    if (el.type === "image" && el.tint) out.add(el.tint);
  }
  return [...out];
}
function swapColour(el: DesignElement, from: string, to: string): Partial<DesignElement> {
  if (el.type === "text") return { fill: swapFill(el.fill, from, to), ...(el.background?.color === from ? { background: { ...el.background, color: to } } : {}) } as Partial<TextElement>;
  if (el.type === "shape") return { fill: swapFill(el.fill, from, to) } as Partial<ShapeElement>;
  if (el.type === "icon") return el.color === from ? ({ color: to } as Partial<IconElement>) : {};
  if (el.type === "image" && el.tint === from) return { tint: to } as Partial<ImageElement>;
  return {};
}

function Colours({ els }: { els: DesignElement[] }) {
  const { brandColors } = useEditorCtx();
  const one = els.length === 1 ? els[0] : null;
  if (one?.type === "image" && one.lottie) {
    const spec = one.lottie;
    if (!LOTTIE_PACK.find((p) => p.key === spec.pack)?.recolour) return null;
    return <ColorInput dot label="Colour" value={spec.color ?? "#7955E9"} extra={brandColors} onChange={(c) => void recolourSticker(one, { color: c })} />;
  }
  if (one?.type === "image" && !one.qr && !one.tint) return <FlatColour el={one} brandColors={brandColors} />;
  const list = coloursOf(els).slice(0, 5);
  // the key is the place, not the colour: the picker stays open while its colour changes
  return list.map((c, i) => <ColorInput key={i} dot label={list.length > 1 ? `Colour ${i + 1}` : "Colour"} value={c} extra={brandColors} onChange={(to) => update(els, (el) => swapColour(el, c, to))} />);
}

/** A picture of one flat colour (a box or badge from an imported design) can be recoloured too. */
function FlatColour({ el, brandColors }: { el: ImageElement; brandColors: string[] }) {
  const img = useImage(el.src);
  const flat = useMemo(() => (img ? flatColor(img) : null), [img]);
  return flat ? <ColorInput dot label="Colour" value={flat} extra={brandColors} onChange={(c) => update([el], { tint: c } as Partial<ImageElement>)} /> : null;
}

/* ---------- photos ---------- */

function PhotoTools({ el, big }: { el: ImageElement; big?: string }) {
  const { openTab, setReplaceTarget, openProps } = useEditorCtx();
  if (el.qr) return <button type="button" className={cn(word, "lg:hidden")} onClick={openProps}><Pencil className="size-4" /> QR details</button>;
  if (el.lottie) return null;
  const replace = () => {
    setReplaceTarget(el.id);
    openTab("uploads");
  };
  return (
    <>
      <button type="button" className={cn(word, el.placeholder && "bg-brand text-white! hover:bg-brand-deep!")} onClick={replace}>
        {el.placeholder ? <><ImagePlus className="size-4" /> Add photo</> : <><Replace className="size-4" /> Replace</>}
      </button>
      {!el.placeholder && <IconBtn className={cn("shrink-0", big)} label="Crop: move and zoom the photo in its box" onClick={() => st().setAdjustingImage(el.id)}><Crop className="size-4" /></IconBtn>}
      {/* computers have it in the side panel */}
      {!el.placeholder && el.src.startsWith("/uploads/users/") && <RemoveBgButton el={el} className={cn(word, "disabled:opacity-40 lg:hidden")} />}
    </>
  );
}

/* ---------- border and corners ---------- */

function EdgeTools({ el, big }: { el: ShapeElement | ImageElement; big?: string }) {
  const { brandColors } = useEditorCtx();
  const short = Math.min(el.width, el.height);
  const corners = el.type === "image" ? !el.frame : el.shape === "rect" || el.shape === "line";
  const border = el.type === "image" || !["path", "ring"].includes(el.shape);
  if (!corners && !border) return null;
  const width = el.stroke?.width ?? 0;
  const maxWidth = Math.max(12, Math.round(short * 0.15));
  return (
    <Popover label={corners && border ? "Border and corners" : corners ? "Corners" : "Border"} className={big} trigger={<SquareRoundCorner className="size-4" />}>
      <div className="space-y-3">
        {corners && (
          <div>
            <Row label="Round corners"><NumberInput label="Corner radius" value={Math.min(el.cornerRadius ?? 0, short / 2)} min={0} max={Math.ceil(short / 2)} onChange={(v) => update([el], { cornerRadius: v } as Partial<ShapeElement>)} className="w-16" /></Row>
            <Slider label="Round corners" value={Math.min(el.cornerRadius ?? 0, short / 2)} min={0} max={Math.ceil(short / 2)} onLive={(v) => update([el], { cornerRadius: v } as Partial<ShapeElement>, true)} onDone={() => st().commit()} />
          </div>
        )}
        {border && (
          <div>
            <Row label="Border">
              {width > 0 && <ColorInput dot label="Border colour" value={el.stroke!.color} extra={brandColors} onChange={(c) => update([el], (e) => ({ stroke: { width: e.stroke?.width ?? width, color: c } }))} />}
              <NumberInput label="Border width" value={width} min={0} max={200} onChange={(v) => update([el], { stroke: v ? { color: el.stroke?.color ?? "#101828", width: v } : undefined })} className="w-16" />
            </Row>
            <Slider label="Border width" value={Math.min(width, maxWidth)} min={0} max={maxWidth} step={0.5} onLive={(v) => update([el], (e) => ({ stroke: { color: e.stroke?.color ?? "#101828", width: v } }), true)} onDone={() => st().commit()} />
          </div>
        )}
      </div>
    </Popover>
  );
}

/* ---------- position, transparency ---------- */

function Position({ els }: { els: DesignElement[] }) {
  const one = els.length === 1 ? els[0] : null;
  const blocks = blockCount(els);
  return (
    <>
      <Section title="On the page"><AlignButtons to="page" /></Section>
      {blocks > 1 && (
        <Section title="To each other">
          <AlignButtons to="selection" />
          <SpreadButtons count={blocks} />
        </Section>
      )}
      <Section title="Layer"><LayerButtons words /></Section>
      {one && (
        <Section title="Turn and flip">
          <div className="flex items-center gap-1">
            <NumberInput label="Rotation" value={one.rotation} suffix="°" onChange={(v) => update([one], (e) => turnPatch(e, v))} className="mr-auto w-24" />
            <IconBtn label="Flip left to right" active={!!one.flipX} onClick={() => update([one], { flipX: !one.flipX })}><FlipHorizontal2 className="size-4" /></IconBtn>
            <IconBtn label="Flip upside down" active={!!one.flipY} onClick={() => update([one], { flipY: !one.flipY })}><FlipVertical2 className="size-4" /></IconBtn>
          </div>
        </Section>
      )}
    </>
  );
}

function Opacity({ els }: { els: DesignElement[] }) {
  const v = Math.round((els[0].opacity ?? 1) * 100);
  return (
    <>
      <Row label="Transparency"><NumberInput label="Opacity" value={v} min={0} max={100} suffix="%" onChange={(n) => update(els, { opacity: n / 100 })} className="w-20" /></Row>
      <div className="mt-1.5"><Slider label="Opacity" value={v} min={0} max={100} onLive={(n) => update(els, { opacity: n / 100 }, true)} onDone={() => st().commit()} /></div>
    </>
  );
}

/* ---------- the "more" menu, also on right-click ---------- */

type Item = { label: string; icon: typeof Copy; keys?: string; run: () => void; danger?: boolean; off?: boolean } | null;

function useMenuItems(): Item[] {
  const { setReplaceTarget, openTab } = useEditorCtx();
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const selected = useEditor((s) => s.selected);
  const clip = useEditor((s) => s.clipboard.length > 0);
  const els = page.elements.filter((e) => selected.includes(e.id));
  const s = st();
  const paste: Item = { label: "Paste", icon: ClipboardPaste, keys: "Ctrl V", run: () => s.paste(), off: !clip };
  if (!els.length) return [paste, { label: "Select everything", icon: GroupIcon, keys: "Ctrl A", run: () => s.select(page.elements.filter((e) => !e.hidden && !e.locked).map((e) => e.id)), off: !page.elements.length }];
  const locked = els.every((e) => e.locked);
  const one = els.length === 1 ? els[0] : null;
  const photo = one?.type === "image" && !one.qr && !one.lottie && !one.placeholder ? one : null;
  const oneGroup = els.length > 1 && !!els[0].groupId && els.every((e) => e.groupId === els[0].groupId);
  const toBackground = () => {
    if (!photo) return;
    s.commitDoc((d) => ({ ...d, pages: d.pages.map((p, i) => (i === s.pageIndex ? { ...p, background: { type: "image" as const, src: photo.src }, elements: p.elements.filter((e) => e.id !== photo.id) } : p)) }));
    s.select([]);
  };
  const own: (Item | false)[] = [
    one?.type === "text" && !locked && { label: "Edit text", icon: Pencil, keys: "Enter", run: () => s.setEditingText(one.id) },
    one?.type === "image" && !one.qr && !one.lottie && !locked && { label: one.placeholder ? "Add photo" : "Replace photo", icon: Replace, run: () => { setReplaceTarget(one.id); openTab("uploads"); } },
    photo && !locked && { label: "Set as background", icon: Wallpaper, run: toBackground },
  ];
  const list: (Item | false)[] = [
    ...own,
    own.some(Boolean) && null,
    { label: "Copy", icon: Copy, keys: "Ctrl C", run: () => s.copy() },
    paste,
    { label: "Duplicate", icon: CopyPlus, keys: "Ctrl D", run: () => s.duplicateSelected() },
    null,
    { label: "Bring to front", icon: BringToFront, run: () => s.reorder("front") },
    { label: "Send to back", icon: SendToBack, run: () => s.reorder("back") },
    els.length > 1 && !oneGroup && { label: "Group", icon: GroupIcon, keys: "Ctrl G", run: () => s.group() },
    els.some((e) => e.groupId) && { label: "Ungroup", icon: Ungroup, keys: "Ctrl Shift G", run: () => s.ungroup() },
    { label: locked ? "Unlock" : "Lock", icon: locked ? Unlock : Lock, run: () => update(els, { locked: !locked }) },
    null,
    { label: "Delete", icon: Trash2, keys: "Del", run: () => s.removeSelected(), danger: true, off: locked },
  ];
  return list.filter((x): x is Item => x !== false);
}

function MenuList({ close }: { close: () => void }) {
  const items = useMenuItems();
  return (
    <div role="menu" className="p-1.5">
      {items.map((it, i) =>
        !it ? (
          <Fragment key={i}><span className="my-1 block h-px bg-line" /></Fragment>
        ) : (
          <button
            key={it.label}
            type="button"
            role="menuitem"
            disabled={it.off}
            onClick={() => {
              close();
              it.run();
            }}
            className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition hover:bg-ink/5 disabled:pointer-events-none disabled:opacity-40", it.danger && "text-coral")}
          >
            <it.icon className="size-4 shrink-0" />
            <span className="flex-1">{it.label}</span>
            {it.keys && <kbd className="hidden font-sans text-[11px] text-muted lg:inline">{it.keys}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}

function More({ docked }: { docked: boolean }) {
  return (
    <Popover label="More" className={docked ? "size-10!" : undefined} trigger={<Ellipsis className="size-4" />} panelClass="w-56">
      {(close) => <MenuList close={close} />}
    </Popover>
  );
}

/** The same menu where the mouse was right-clicked. */
export function ContextMenu({ at, onClose }: { at: { x: number; y: number }; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const p = ref.current;
    if (p) setPos({ left: Math.max(8, Math.min(at.x, window.innerWidth - p.offsetWidth - 8)), top: Math.max(8, Math.min(at.y, window.innerHeight - p.offsetHeight - 8)) });
  }, [at]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return createPortal(
    <div onContextMenu={(e) => e.preventDefault()}>
      <div className="fixed inset-0 z-[60]" onMouseDown={onClose} />
      <div ref={ref} style={pos ?? { left: 0, top: 0, visibility: "hidden" }} className="fixed z-[61] w-56 rounded-2xl border border-line bg-white text-ink shadow-xl">
        <MenuList close={onClose} />
      </div>
    </div>,
    document.body,
  );
}
