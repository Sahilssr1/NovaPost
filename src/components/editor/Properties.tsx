"use client";
import { useMemo, useRef, useState } from "react";
import { FRAMES } from "@/lib/design/frames";
import { HindiSuggestions, HindiToggle, useHindiTyping } from "./hindi";
import { isMulticolorIcon } from "@/lib/icon-sets";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, Bold, BringToFront, Copy, FlipHorizontal2, FlipVertical2, Group as GroupIcon, Italic, Lock, SendToBack,
  Trash2, Underline, Ungroup, Unlock, CaseUpper, AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
  ChevronUp, ChevronDown, Replace, Eraser, Sparkles, Maximize2, History, AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter,
} from "lucide-react";
import type { DesignElement, ImageElement, ShapeElement, TextElement, IconElement, Animation } from "@/lib/design/types";
import { BRAND_ROLES } from "@/lib/design/types";
import { fontWeights, loadFont } from "@/lib/design/google-fonts";
import { TEXT_EFFECTS, isCurved, mainColor } from "@/lib/design/text-effects";
import { PHOTO_LOOKS, sameLook, type PhotoFilters } from "@/lib/design/photo-filters";
import { FontPicker, useFontList } from "./FontPicker";
import { useSetBackground } from "./background";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";
import { ColorInput, FillEditor, IconBtn, NumberInput, Row, Section, Slider } from "./controls";
import { alignBox, iconLabel } from "./ops";
import { lottiePoster } from "./lottie";
import { LOTTIE_PACK } from "@/lib/design/lottie-pack";
import { cropFor, filterImage, flatColor, imageSize, useImage, withCurveBox, type DrawableImage } from "./render-utils";
import { QrProps } from "./QrPanel";
import type { QrSpec } from "@/lib/design/qr";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";

const ROLE_LABEL: Record<string, string> = {
  "brand.name": "Business name", "brand.tagline": "Tagline", "brand.phone": "Phone", "brand.whatsapp": "WhatsApp", "brand.website": "Website",
  "brand.email": "Email", "brand.address": "Address", "brand.social": "Social handle", "brand.logo": "Logo",
};

export function Properties({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const selected = useEditor((s) => s.selected);
  const page = doc.pages[pageIndex];
  const els = page?.elements.filter((e) => selected.includes(e.id)) ?? [];

  return (
    <aside
      className={`${open ? "fixed inset-y-0 right-0 z-40 flex shadow-2xl" : "hidden"} w-[min(88vw,300px)] shrink-0 flex-col overflow-y-auto scrollbar-thin border-l border-line bg-white lg:static lg:z-auto lg:flex lg:w-72 lg:shadow-none`}
      aria-label="Properties"
    >
      {onClose && (
        <button type="button" onClick={onClose} className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-4 py-2.5 text-sm font-semibold lg:hidden">
          Properties <span className="text-xs text-brand">Done</span>
        </button>
      )}
      {els.length === 0 ? <PageProps /> : els.length === 1 ? <SingleProps el={els[0]} /> : <MultiProps els={els} />}
    </aside>
  );
}

/* ---------- helpers ---------- */

function useUpdate(ids: string[]) {
  const s = useEditor.getState;
  return {
    set: (patch: Partial<DesignElement> | ((el: DesignElement) => Partial<DesignElement>)) => s().updateElements(ids, patch),
    live: (patch: Partial<DesignElement> | ((el: DesignElement) => Partial<DesignElement>)) => s().updateElements(ids, patch, true),
    done: () => s().commit(),
  };
}

function ArrangeBar({ ids, locked }: { ids: string[]; locked: boolean }) {
  const st = useEditor.getState;
  const multi = ids.length > 1;
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const grouped = page.elements.some((e) => ids.includes(e.id) && e.groupId);
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-line px-3 py-2">
      <IconBtn label="Bring forward (Ctrl+])" onClick={() => st().reorder("forward")}><ChevronUp className="size-4" /></IconBtn>
      <IconBtn label="Send backward (Ctrl+[)" onClick={() => st().reorder("backward")}><ChevronDown className="size-4" /></IconBtn>
      <IconBtn label="Bring to front" onClick={() => st().reorder("front")}><BringToFront className="size-4" /></IconBtn>
      <IconBtn label="Send to back" onClick={() => st().reorder("back")}><SendToBack className="size-4" /></IconBtn>
      {multi && !grouped && <IconBtn label="Group (Ctrl+G)" onClick={() => st().group()}><GroupIcon className="size-4" /></IconBtn>}
      {grouped && <IconBtn label="Ungroup (Ctrl+Shift+G)" onClick={() => st().ungroup()}><Ungroup className="size-4" /></IconBtn>}
      <IconBtn label={locked ? "Unlock" : "Lock"} active={locked} onClick={() => st().updateElements(ids, { locked: !locked })}>{locked ? <Lock className="size-4" /> : <Unlock className="size-4" />}</IconBtn>
      <IconBtn label="Duplicate (Ctrl+D)" onClick={() => st().duplicateSelected()}><Copy className="size-4" /></IconBtn>
      <IconBtn label="Delete (Del)" disabled={locked} onClick={() => st().removeSelected()} className="text-coral"><Trash2 className="size-4" /></IconBtn>
    </div>
  );
}

function AlignToPage({ ids }: { ids: string[] }) {
  const st = useEditor.getState;
  const go = (how: Parameters<typeof alignBox>[2]) => {
    const { doc } = st();
    const els = doc.pages[st().pageIndex].elements.filter((e) => ids.includes(e.id));
    if (els.length === 1) return st().updateElements(ids, alignBox(els[0], doc, how));
    // align a multi-selection as one block
    const minX = Math.min(...els.map((e) => e.x)), maxX = Math.max(...els.map((e) => e.x + e.width));
    const minY = Math.min(...els.map((e) => e.y)), maxY = Math.max(...els.map((e) => e.y + e.height));
    const block = { x: minX, y: minY, width: maxX - minX, height: maxY - minY } as DesignElement;
    const target = alignBox(block, doc, how);
    const dx = target.x != null ? target.x - minX : 0, dy = target.y != null ? target.y - minY : 0;
    st().updateElements(ids, (e) => ({ x: e.x + dx, y: e.y + dy }));
  };
  return (
    <div className="grid grid-cols-6 gap-0.5">
      <IconBtn label="Align left" onClick={() => go("left")}><AlignStartVertical className="size-4" /></IconBtn>
      <IconBtn label="Align centre" onClick={() => go("hcenter")}><AlignCenterVertical className="size-4" /></IconBtn>
      <IconBtn label="Align right" onClick={() => go("right")}><AlignEndVertical className="size-4" /></IconBtn>
      <IconBtn label="Align top" onClick={() => go("top")}><AlignStartHorizontal className="size-4" /></IconBtn>
      <IconBtn label="Align middle" onClick={() => go("vcenter")}><AlignCenterHorizontal className="size-4" /></IconBtn>
      <IconBtn label="Align bottom" onClick={() => go("bottom")}><AlignEndHorizontal className="size-4" /></IconBtn>
    </div>
  );
}

/* ---------- multi ---------- */

/** Align a multi-selection to each other (not the page) and distribute equal spacing. */
function AlignAndDistribute({ els }: { els: DesignElement[] }) {
  const st = useEditor.getState;
  const ids = els.map((e) => e.id);
  const minX = Math.min(...els.map((e) => e.x));
  const maxX = Math.max(...els.map((e) => e.x + e.width));
  const minY = Math.min(...els.map((e) => e.y));
  const maxY = Math.max(...els.map((e) => e.y + e.height));
  const align = (how: "left" | "center" | "right" | "top" | "middle" | "bottom") => {
    st().updateElements(ids, (e) => {
      switch (how) {
        case "left": return { x: minX };
        case "center": return { x: (minX + maxX) / 2 - e.width / 2 };
        case "right": return { x: maxX - e.width };
        case "top": return { y: minY };
        case "middle": return { y: (minY + maxY) / 2 - e.height / 2 };
        case "bottom": return { y: maxY - e.height };
      }
    });
  };
  const distribute = (axis: "x" | "y") => {
    if (els.length < 3) return;
    const sorted = [...els].sort((a, b) => a[axis] - b[axis]);
    const size = axis === "x" ? "width" : "height";
    const start = sorted[0][axis];
    const end = sorted[sorted.length - 1][axis] + sorted[sorted.length - 1][size];
    const totalSize = sorted.reduce((sum, e) => sum + e[size], 0);
    const gap = (end - start - totalSize) / (sorted.length - 1);
    const pos = new Map<string, number>();
    let cursor = start;
    for (const e of sorted) {
      pos.set(e.id, cursor);
      cursor += e[size] + gap;
    }
    st().updateElements(ids, (e) => ({ [axis]: pos.get(e.id) ?? e[axis] }) as Partial<DesignElement>);
  };
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-0.5">
        <IconBtn label="Align left edges" onClick={() => align("left")}><AlignStartVertical className="size-4" /></IconBtn>
        <IconBtn label="Align centres horizontally" onClick={() => align("center")}><AlignCenterVertical className="size-4" /></IconBtn>
        <IconBtn label="Align right edges" onClick={() => align("right")}><AlignEndVertical className="size-4" /></IconBtn>
        <IconBtn label="Align top edges" onClick={() => align("top")}><AlignStartHorizontal className="size-4" /></IconBtn>
        <IconBtn label="Align middles vertically" onClick={() => align("middle")}><AlignCenterHorizontal className="size-4" /></IconBtn>
        <IconBtn label="Align bottom edges" onClick={() => align("bottom")}><AlignEndHorizontal className="size-4" /></IconBtn>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={els.length < 3} onClick={() => distribute("x")} className="flex items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand disabled:opacity-40">
          <AlignHorizontalDistributeCenter className="size-4" /> Space evenly ↔
        </button>
        <button type="button" disabled={els.length < 3} onClick={() => distribute("y")} className="flex items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand disabled:opacity-40">
          <AlignVerticalDistributeCenter className="size-4" /> Space evenly ↕
        </button>
      </div>
      {els.length < 3 && <p className="text-xs text-muted">Select 3 or more elements to distribute spacing evenly.</p>}
    </div>
  );
}

function MultiProps({ els }: { els: DesignElement[] }) {
  const ids = els.map((e) => e.id);
  const u = useUpdate(ids);
  const locked = els.every((e) => e.locked);
  const op = els[0].opacity ?? 1;
  return (
    <>
      <div className="px-4 pt-4 text-sm font-semibold">{els.length} elements selected</div>
      <ArrangeBar ids={ids} locked={locked} />
      <Section title="Align to each other & spacing"><AlignAndDistribute els={els} /></Section>
      <Section title="Align to page"><AlignToPage ids={ids} /></Section>
      <Section title="Transparency">
        <Slider label="Opacity" value={op * 100} min={0} max={100} onLive={(v) => u.live({ opacity: v / 100 })} onDone={u.done} />
      </Section>
    </>
  );
}

/* ---------- single ---------- */

function SingleProps({ el }: { el: DesignElement }) {
  const ids = [el.id];
  const u = useUpdate(ids);
  const { brandColors } = useEditorCtx();
  return (
    <>
      <div className="flex items-center justify-between px-4 pt-4">
        <input
          aria-label="Layer name"
          defaultValue={(el.type === "icon" && el.name === el.icon ? iconLabel(el.icon) : el.name) ?? el.type}
          key={el.id}
          onBlur={(e) => e.target.value !== el.name && u.set({ name: e.target.value.slice(0, 120) })}
          className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-sm font-semibold capitalize outline-none hover:bg-ink/5 focus:bg-ink/5"
        />
        {el.role && <span className="ml-2 shrink-0 rounded-full bg-mint px-2 py-0.5 text-[10px] font-semibold text-ink">{ROLE_LABEL[el.role]}</span>}
      </div>
      <ArrangeBar ids={ids} locked={!!el.locked} />
      {el.type === "text" && <TextProps el={el} />}
      {el.type === "image" && (el.lottie ? <LottieProps el={el} brandColors={brandColors} /> : el.qr ? <QrProps el={el as ImageElement & { qr: QrSpec }} /> : <ImageProps el={el} brandColors={brandColors} />)}
      {el.type === "shape" && <ShapeProps el={el} brandColors={brandColors} />}
      {el.type === "icon" && <IconProps el={el} brandColors={brandColors} />}
      <Section title="Position & size">
        <AlignToPage ids={ids} />
        <div className="grid grid-cols-2 gap-2">
          <Row label="X"><NumberInput label="X" value={el.x} onChange={(v) => u.set({ x: v })} className="w-[5.5rem]" /></Row>
          <Row label="Y"><NumberInput label="Y" value={el.y} onChange={(v) => u.set({ y: v })} className="w-[5.5rem]" /></Row>
          <Row label="W"><NumberInput label="Width" value={el.width} min={4} onChange={(v) => u.set({ width: v })} className="w-[5.5rem]" /></Row>
          <Row label="H"><NumberInput label="Height" value={el.height} min={4} onChange={(v) => u.set({ height: v })} className="w-[5.5rem]" /></Row>
        </div>
        <Row label="Rotation"><NumberInput label="Rotation" value={el.rotation} min={-360} max={360} suffix="°" onChange={(v) => u.set({ rotation: v })} /></Row>
        <div className="flex gap-1">
          <IconBtn label="Flip horizontal" active={el.flipX} onClick={() => u.set({ flipX: !el.flipX })}><FlipHorizontal2 className="size-4" /></IconBtn>
          <IconBtn label="Flip vertical" active={el.flipY} onClick={() => u.set({ flipY: !el.flipY })}><FlipVertical2 className="size-4" /></IconBtn>
        </div>
      </Section>
      <Section title="Transparency">
        <Slider label="Opacity" value={(el.opacity ?? 1) * 100} min={0} max={100} onLive={(v) => u.live({ opacity: v / 100 })} onDone={u.done} />
      </Section>
      <EffectsProps el={el} />
      <AnimationProps el={el} />
      <Section title="Business detail slot">
        <Row label="Fills with">
          <select
            aria-label="Brand role"
            value={el.role ?? ""}
            onChange={(e) => u.set({ role: (e.target.value || undefined) as DesignElement["role"] })}
            className="max-w-[9.5rem] rounded-lg border border-line bg-white px-2 py-1.5 text-xs"
          >
            <option value="">Nothing</option>
            {BRAND_ROLES.filter((r) => (el.type === "image" ? r === "brand.logo" : el.type === "text" ? r !== "brand.logo" : false)).map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]}</option>
            ))}
          </select>
        </Row>
        <p className="text-xs text-muted">Slots are filled automatically by “Apply business details”.</p>
      </Section>
    </>
  );
}

function TextProps({ el }: { el: TextElement }) {
  const upd = useUpdate([el.id]);
  // curved text: keep its box around the letters whatever changes (words, size, font…)
  const u = { ...upd, set: (patch: Partial<TextElement>) => upd.set(withCurveBox(el, patch)) };
  const curved = isCurved(el);
  const { brandColors, openTab, ai } = useEditorCtx();
  useFontList(); // re-render once the full list (with each font's weights) has loaded
  const weights = fontWeights(el.fontFamily);
  const box = useRef<HTMLTextAreaElement>(null);
  const hindi = useHindiTyping(box);
  return (
    <>
    <Section title="Text" right={<HindiToggle />}>
      <textarea
        ref={box}
        aria-label="Text content"
        key={el.id + el.text}
        defaultValue={el.text}
        rows={2}
        onInput={hindi.onInput}
        onBlur={(e) => e.target.value !== el.text && u.set({ text: e.target.value })}
        className="w-full resize-y rounded-lg border border-line px-2.5 py-2 text-sm outline-none focus:border-brand"
      />
      <HindiSuggestions current={hindi.current} pick={hindi.pick} />
      <FontPicker
        value={el.fontFamily}
        onChange={async (family, item) => {
          const ws = item?.w ?? fontWeights(family);
          const w = ws.includes(el.fontWeight) ? el.fontWeight : ws.reduce((a, b) => (Math.abs(b - el.fontWeight) < Math.abs(a - el.fontWeight) ? b : a));
          if (curved) {
            // the letters must be loaded first, so the curve is measured with the new font
            await loadFont(family);
            await document.fonts.load(`${w} 24px "${family}"`, el.text).catch(() => undefined);
          }
          u.set({ fontFamily: family, fontWeight: w });
        }}
      />
      <div className="flex gap-2">
        <select aria-label="Font weight" value={el.fontWeight} onChange={(e) => u.set({ fontWeight: Number(e.target.value) })} className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2 py-1.5 text-sm">
          {weights.map((w) => <option key={w} value={w}>{({ 100: "Thin", 200: "Extra light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold", 900: "Black" } as Record<number, string>)[w]}</option>)}
        </select>
        <NumberInput label="Font size" value={el.fontSize} min={4} max={2000} onChange={(v) => u.set({ fontSize: v })} className="w-20" suffix="px" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Seg>
          <IconBtn className="size-7" label="Bold" active={el.fontWeight >= 700} onClick={() => u.set({ fontWeight: el.fontWeight >= 700 ? 400 : Math.max(...weights.filter((w) => w >= 700), 700) })}><Bold className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Italic" active={el.italic} onClick={() => u.set({ italic: !el.italic })}><Italic className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Underline" active={el.underline} onClick={() => u.set({ underline: !el.underline })}><Underline className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Capital letters" active={el.uppercase} onClick={() => u.set({ uppercase: !el.uppercase })}><CaseUpper className="size-3.5" /></IconBtn>
        </Seg>
        <Seg>
          <IconBtn className="size-7" label="Align left" active={el.align === "left"} onClick={() => u.set({ align: "left" })}><AlignLeft className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Align centre" active={el.align === "center"} onClick={() => u.set({ align: "center" })}><AlignCenter className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Align right" active={el.align === "right"} onClick={() => u.set({ align: "right" })}><AlignRight className="size-3.5" /></IconBtn>
        </Seg>
      </div>
      <div className="flex items-end gap-2">
        <MiniField label="Line gap">
          <NumberInput label="Line height" value={el.lineHeight} min={0.5} max={4} step={0.05} onChange={(v) => u.set({ lineHeight: v })} className="w-full" />
        </MiniField>
        <MiniField label="Letter gap">
          <NumberInput label="Letter spacing" value={el.letterSpacing} min={-20} max={200} step={0.5} onChange={(v) => u.set({ letterSpacing: v })} className="w-full" />
        </MiniField>
      </div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink/75">Position in box</span>
        <Seg>
          <IconBtn className="size-7" label="Text at the top of the box" active={el.verticalAlign === "top"} onClick={() => u.set({ verticalAlign: "top" })}><ArrowUpToLine className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Text in the middle of the box" active={el.verticalAlign === "middle"} onClick={() => u.set({ verticalAlign: "middle" })}><AlignCenterHorizontal className="size-3.5" /></IconBtn>
          <IconBtn className="size-7" label="Text at the bottom of the box" active={el.verticalAlign === "bottom"} onClick={() => u.set({ verticalAlign: "bottom" })}><ArrowDownToLine className="size-3.5" /></IconBtn>
        </Seg>
      </div>
      <FillEditor fill={el.fill} brandColors={brandColors} onChange={(fill) => u.set({ fill })} />
      <Toggle label="Shrink text to fit the box" checked={!!el.autoFit} onChange={(v) => u.set({ autoFit: v })} />
      <Toggle label="Colour behind the text" checked={!!el.background} onChange={(v) => u.set({ background: v ? { color: "#FFD447", padding: el.fontSize * 0.25, radius: el.fontSize * 0.2 } : undefined })} />
      {el.background && (
        <>
          <Row label="Colour"><ColorInput value={el.background.color} extra={brandColors} onChange={(c) => u.set({ background: { ...el.background!, color: c } })} /></Row>
          <Row label="Padding"><NumberInput label="Highlight padding" value={el.background.padding} min={0} max={200} onChange={(v) => u.set({ background: { ...el.background!, padding: v } })} /></Row>
          <Row label="Roundness"><NumberInput label="Highlight radius" value={el.background.radius} min={0} max={500} onChange={(v) => u.set({ background: { ...el.background!, radius: v } })} /></Row>
        </>
      )}
      {ai?.features.text && (
        <button type="button" onClick={() => openTab("ai")} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand/5 py-2 text-xs font-semibold text-brand hover:bg-brand/10">
          <Sparkles className="size-3.5" /> Rewrite with AI
        </button>
      )}
    </Section>
    <TextEffects el={el} />
    </>
  );
}

/** How each effect looks on its button. */
const EFFECT_CSS: Record<string, React.CSSProperties> = {
  lift: { textShadow: "0 3px 6px rgba(0,0,0,.55)" },
  outline: { color: "#FFD447", WebkitTextStroke: "4px #101828", paintOrder: "stroke fill" },
  hollow: { color: "transparent", WebkitTextStroke: "1.2px #7955E9" },
  splice: { color: "transparent", WebkitTextStroke: "1px #101828", textShadow: "2px 2px 0 #FFB627" },
  echo: { textShadow: "-2px 2px 0 rgba(16,24,40,.4), -4px 4px 0 rgba(16,24,40,.2)" },
  glitch: { textShadow: "-1.5px -1px 0 #00E5FF, 1.5px 1px 0 #FF2D78" },
  neon: { color: "#FFE3F4", textShadow: "0 0 3px #FF2D9B, 0 0 9px #FF2D9B" },
};

function TextEffects({ el }: { el: TextElement }) {
  const u = useUpdate([el.id]);
  const { brandColors } = useEditorCtx();
  const e = el.effect;
  const def = TEXT_EFFECTS.find((x) => x.key === e?.type);
  const curve = el.curve ?? 0;
  const setCurve = (v: number, live: boolean) => {
    const patch = (x: DesignElement) => withCurveBox(x as TextElement, { curve: v || undefined });
    if (live) u.live(patch);
    else u.set(patch);
  };
  return (
    <>
      <Section title="Text effects" right={e && <button type="button" className="text-xs font-semibold text-brand" onClick={() => u.set({ effect: undefined })}>None</button>}>
        <div className="grid grid-cols-4 gap-1.5">
          {TEXT_EFFECTS.map((x) => (
            <button
              key={x.key}
              type="button"
              aria-label={`${x.label} text effect`}
              aria-pressed={e?.type === x.key}
              onClick={() => u.set({ effect: e?.type === x.key ? undefined : { type: x.key, amount: x.amount, ...("color" in x ? { color: x.key === "outline" && /^#f{3,6}$/i.test(mainColor(el.fill)) ? "#101828" : x.color } : {}) } })}
              className={cn("rounded-lg pb-1 pt-0.5 ring-1 transition", e?.type === x.key ? "bg-brand/10 ring-2 ring-brand" : "ring-line hover:ring-ink/30")}
            >
              <span aria-hidden className={cn("mx-1 my-1 grid h-9 place-items-center rounded-md text-xl font-extrabold text-[#101828]", x.key === "neon" ? "bg-[#1b1033]" : "bg-[#f1eff8]")}><span style={EFFECT_CSS[x.key]}>Ag</span></span>
              <span className="block text-[10px] font-semibold">{x.label}</span>
            </button>
          ))}
        </div>
        {e && def && (
          <>
            <Row label="Strength"><span className="text-xs tabular-nums text-muted">{Math.round(e.amount)}</span></Row>
            <Slider label="Effect strength" value={e.amount} min={0} max={100} onLive={(v) => u.live({ effect: { ...e, amount: v } })} onDone={u.done} />
            {e.type !== "lift" && e.type !== "glitch" && (
              <Row label="Effect colour"><ColorInput value={e.color ?? mainColor(el.fill)} extra={brandColors} onChange={(c) => u.set({ effect: { ...e, color: c } })} /></Row>
            )}
          </>
        )}
      </Section>
      <Section title="Curve text" right={!!curve && <button type="button" className="text-xs font-semibold text-brand" onClick={() => setCurve(0, false)}>Straight</button>}>
        <div className="grid grid-cols-3 gap-1.5">
          {([["Arch", 30], ["Smile", -30], ["Circle", 100]] as const).map(([name, v]) => (
            <button key={name} type="button" aria-pressed={curve === v} onClick={() => setCurve(v, false)} className={cn("rounded-lg py-2 text-xs font-semibold ring-1", curve === v ? "bg-brand/10 text-brand ring-2 ring-brand" : "ring-line hover:ring-ink/30")}>{name}</button>
          ))}
        </div>
        <Row label="Curve"><span className="text-xs tabular-nums text-muted">{Math.round(curve)}</span></Row>
        <Slider label="Curve" value={curve} min={-100} max={100} onLive={(v) => setCurve(v, true)} onDone={u.done} />
        {isCurved(el) && <p className="text-[11px] text-muted">Curved text is shown on one line. Drag a corner to make it bigger or smaller.</p>}
      </Section>
    </>
  );
}

const SPEEDS = [0.5, 1, 1.5, 2];

function LottieProps({ el, brandColors }: { el: ImageElement; brandColors: string[] }) {
  const u = useUpdate([el.id]);
  const spec = el.lottie ?? {};
  const item = LOTTIE_PACK.find((p) => p.key === spec.pack);
  const change = async (patch: Partial<typeof spec>) => {
    const next = { ...spec, ...patch };
    const poster = await lottiePoster(next);
    u.set({ lottie: next, ...(poster ? { src: poster } : {}) } as Partial<DesignElement>);
  };
  return (
    <Section title="Animated sticker">
      {item?.recolour && <Row label="Colour"><ColorInput value={spec.color ?? "#7955E9"} extra={brandColors} onChange={(c) => change({ color: c })} /></Row>}
      <Row label="Speed">
        <div className="flex gap-1">
          {SPEEDS.map((v) => (
            <button key={v} type="button" onClick={() => change({ speed: v })} className={`rounded-lg px-2 py-1 text-xs font-semibold ring-1 ${(spec.speed ?? 1) === v ? "bg-brand/10 text-brand ring-brand/40" : "ring-line hover:ring-ink/30"}`}>
              {v}×
            </button>
          ))}
        </div>
      </Row>
      <p className="text-xs text-muted">It moves when you press Play and in video (MP4) downloads.</p>
    </Section>
  );
}

function ImageProps({ el, brandColors }: { el: ImageElement; brandColors: string[] }) {
  const u = useUpdate([el.id]);
  const { openTab, setReplaceTarget, ai } = useEditorCtx();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const img = useImage(el.src);
  const crop = el.crop ?? null;
  const zoom = crop ? 1 / crop.width : 1;
  const f = el.filters ?? {};
  const adjusted = Object.values(f).some(Boolean);
  // flat one-colour pictures (an imported box, badge or shape) can be recoloured
  const flat = useMemo(() => (img && !el.lottie && !el.qr ? flatColor(img) : null), [img, el.lottie, el.qr]);

  /** crop expressed as zoom + focal point; keeps the box aspect */
  const setCrop = (z: number, fx: number, fy: number, live = true) => {
    const iw = img ? imageSize(img).w : el.width;
    const ih = img ? imageSize(img).h : el.height;
    const boxR = el.width / el.height;
    const imgR = iw / ih;
    // base (cover) crop in fractions
    let bw = 1, bh = 1;
    if (imgR > boxR) bw = boxR / imgR;
    else bh = imgR / boxR;
    const w = bw / z, h = bh / z;
    const c = { x: Math.max(0, Math.min(1 - w, fx - w / 2)), y: Math.max(0, Math.min(1 - h, fy - h / 2)), width: w, height: h };
    if (live) u.live({ crop: c });
    else u.set({ crop: c });
  };
  const fx = crop ? crop.x + crop.width / 2 : 0.5;
  const fy = crop ? crop.y + crop.height / 2 : 0.5;

  const removeBg = async () => {
    setBusy(true);
    try {
      const r = await api<{ upload: { url: string } }>("/api/ai/remove-bg", { method: "POST", json: { src: el.src } });
      u.set({ src: r.upload.url });
      toast.success("Background removed");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {(flat || el.tint) && (
        <Section title="Colour" right={el.tint && <button type="button" className="text-xs font-semibold text-brand" onClick={() => u.set({ tint: undefined })}>Original</button>}>
          <Row label="Colour"><ColorInput value={el.tint ?? flat ?? "#000000"} extra={brandColors} onChange={(c) => u.set({ tint: c })} /></Row>
        </Section>
      )}
      <Section title="Image">
        <div className={ai?.features.backgroundRemoval ? "grid grid-cols-2 gap-2" : "grid"}>
          <button type="button" onClick={() => { setReplaceTarget(el.id); openTab("uploads"); }} className="flex items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand">
            <Replace className="size-3.5" /> Replace
          </button>
          {ai?.features.backgroundRemoval && <button
            type="button"
            disabled={busy || !el.src.startsWith("/uploads/users/")}
            title={!ai?.features.backgroundRemoval ? "Add REMOVE_BG_API_KEY to .env to enable" : !el.src.startsWith("/uploads/users/") ? "Works on images you uploaded" : "Remove background"}
            onClick={removeBg}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand disabled:opacity-40"
          >
            <Eraser className="size-3.5" /> {busy ? "Working…" : "Remove BG"}
          </button>}
        </div>
        {el.placeholder && <p className="rounded-lg bg-sun/30 px-2.5 py-2 text-xs">{el.frame ? "Empty frame — tap Replace and pick a photo, or select the frame and click any photo." : "This is a placeholder — replace it with your own photo or logo."}</p>}
        {!el.frame && <Row label="Corner radius"><NumberInput label="Corner radius" value={el.cornerRadius ?? 0} min={0} max={2000} onChange={(v) => u.set({ cornerRadius: v })} /></Row>}
      </Section>
      {!el.qr && !el.lottie && (
        <Section title="Frame" right={el.frame && <button type="button" className="text-xs font-semibold text-brand" onClick={() => u.set({ frame: undefined })}>None</button>}>
          <div className="grid grid-cols-6 gap-1.5">
            {FRAMES.map((fr) => (
              <button
                key={fr.key}
                type="button"
                title={fr.label}
                aria-label={`${fr.label} frame`}
                aria-pressed={el.frame === fr.key}
                // frames look best square; a square-ish photo keeps its size, others become square
                onClick={() => u.set(el.frame || Math.abs(el.width / el.height - 1) < 0.02 ? { frame: fr.key } : { frame: fr.key, width: Math.min(el.width, el.height), height: Math.min(el.width, el.height), x: el.x + (el.width - Math.min(el.width, el.height)) / 2, y: el.y + (el.height - Math.min(el.width, el.height)) / 2, crop: undefined })}
                className={cn("grid aspect-square place-items-center rounded-lg p-1 ring-1 transition", el.frame === fr.key ? "bg-brand/10 ring-2 ring-brand" : "ring-line hover:ring-ink/30")}
              >
                <svg viewBox="-3 -3 106 106" className="size-full" aria-hidden="true"><path d={fr.d} fill="currentColor" className="text-ink/40" /></svg>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted">Move or zoom the photo inside the frame with Crop below, or double-click it on the canvas.</p>
        </Section>
      )}
      <Section title="Crop" right={crop && <button type="button" className="text-xs font-semibold text-brand" onClick={() => u.set({ crop: undefined })}>Reset</button>}>
        <Row label="Zoom"><span className="text-xs tabular-nums text-muted">{zoom.toFixed(2)}×</span></Row>
        <Slider label="Crop zoom" value={zoom} min={1} max={4} step={0.01} onLive={(z) => setCrop(z, fx, fy)} onDone={u.done} />
        <Row label="Horizontal"><span /></Row>
        <Slider label="Crop horizontal" value={fx} min={0} max={1} step={0.005} onLive={(x) => setCrop(zoom, x, fy)} onDone={u.done} />
        <Row label="Vertical"><span /></Row>
        <Slider label="Crop vertical" value={fy} min={0} max={1} step={0.005} onLive={(y) => setCrop(zoom, fx, y)} onDone={u.done} />
      </Section>
      {!el.qr && <PhotoLooks el={el} img={img} />}
      <Section title="Adjust" right={adjusted && <button type="button" className="text-xs font-semibold text-brand" onClick={() => u.set({ filters: undefined })}>Reset</button>}>
        {([["brightness", "Brightness", -0.6, 0.6], ["contrast", "Contrast", -1, 1], ["saturation", "Saturation", -1, 1], ["warmth", "Warmth", -1, 1], ["fade", "Fade", 0, 1]] as const).map(([k, label, min, max]) => (
          <div key={k}>
            <Row label={label}><span className="text-xs tabular-nums text-muted">{Math.round((f[k] ?? 0) * 100)}</span></Row>
            <Slider label={label} value={f[k] ?? 0} min={min} max={max} step={0.01} onLive={(v) => u.live({ filters: { ...f, [k]: v } })} onDone={u.done} />
          </div>
        ))}
        <Row label="Blur"><span className="text-xs tabular-nums text-muted">{f.blur ?? 0}</span></Row>
        <Slider label="Blur" value={f.blur ?? 0} min={0} max={40} onLive={(v) => u.live({ filters: { ...f, blur: v } })} onDone={u.done} />
        <label className="flex items-center justify-between text-sm">
          <span className="text-ink/70">Black & white</span>
          <input type="checkbox" checked={!!f.grayscale} onChange={(e) => u.set({ filters: { ...f, grayscale: e.target.checked } })} className="size-4 accent-[#7955E9]" />
        </label>
      </Section>
    </>
  );
}

/** One-tap photo looks, each shown on the user's own photo. */
function PhotoLooks({ el, img }: { el: ImageElement; img: DrawableImage | null }) {
  const u = useUpdate([el.id]);
  const f = el.filters ?? {};
  const thumbs = useMemo(() => {
    if (!img) return null;
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    const k = cropFor(img, 1, 1);
    c.getContext("2d")?.drawImage(img, k.x, k.y, k.width, k.height, 0, 0, 96, 96);
    try {
      return PHOTO_LOOKS.map((l) => (filterImage(c, l.f) as HTMLCanvasElement).toDataURL("image/webp", 0.8));
    } catch {
      return null; // a picture from another site can't be read, so it can't be filtered either
    }
  }, [img]);
  if (!thumbs) return null;
  return (
    <Section title="Filters">
      <div className="grid grid-cols-4 gap-1.5">
        {PHOTO_LOOKS.map((l, i) => {
          const on = sameLook(f, l.f);
          return (
            <button
              key={l.key}
              type="button"
              aria-label={`${l.label} filter`}
              aria-pressed={on}
              onClick={() => {
                const next: PhotoFilters = { ...l.f, ...(f.blur ? { blur: f.blur } : {}) };
                u.set({ filters: Object.keys(next).length ? next : undefined });
              }}
              className="min-w-0 text-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbs[i]} alt="" className={cn("aspect-square w-full rounded-lg object-cover", on ? "ring-2 ring-brand" : "ring-1 ring-line hover:ring-ink/30")} />
              <span className={cn("mt-0.5 block truncate text-[10px] font-semibold", on && "text-brand")}>{l.label}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function ShapeProps({ el, brandColors }: { el: ShapeElement; brandColors: string[] }) {
  const u = useUpdate([el.id]);
  return (
    <Section title="Shape">
      <FillEditor fill={el.fill} brandColors={brandColors} onChange={(fill) => u.set({ fill })} />
      {(el.shape === "rect" || el.shape === "line") && <Row label="Corner radius"><NumberInput label="Corner radius" value={el.cornerRadius ?? 0} min={0} max={2000} onChange={(v) => u.set({ cornerRadius: v })} /></Row>}
      {el.shape === "polygon" && <Row label="Sides"><NumberInput label="Sides" value={el.sides ?? 6} min={3} max={24} onChange={(v) => u.set({ sides: Math.round(v) })} /></Row>}
      {el.shape === "star" && (
        <>
          <Row label="Points"><NumberInput label="Points" value={el.points ?? 5} min={3} max={40} onChange={(v) => u.set({ points: Math.round(v) })} /></Row>
          <Row label="Inner size"><NumberInput label="Inner ratio" value={el.innerRatio ?? 0.45} min={0.05} max={0.95} step={0.05} onChange={(v) => u.set({ innerRatio: v })} /></Row>
        </>
      )}
    </Section>
  );
}

function IconProps({ el, brandColors }: { el: IconElement; brandColors: string[] }) {
  const u = useUpdate([el.id]);
  return (
    <Section title={isMulticolorIcon(el.icon) ? "Emoji / sticker" : "Icon"}>
      {isMulticolorIcon(el.icon) ? (
        <p className="text-xs text-muted">This one keeps its own colours. Use opacity, shadow or flip to change it.</p>
      ) : (
        <Row label="Colour"><ColorInput value={el.color} extra={brandColors} onChange={(c) => u.set({ color: c })} /></Row>
      )}
      <p className="truncate text-xs text-muted">{el.icon}</p>
    </Section>
  );
}

function EffectsProps({ el }: { el: DesignElement }) {
  const u = useUpdate([el.id]);
  const { brandColors } = useEditorCtx();
  const base = Math.max(el.width, el.height);
  return (
    <>
      <Section title="Shadow" right={<input type="checkbox" aria-label="Shadow" checked={!!el.shadow} onChange={(e) => u.set({ shadow: e.target.checked ? { color: "rgba(0,0,0,0.35)", blur: Math.round(base * 0.06), offsetX: 0, offsetY: Math.round(base * 0.03) } : undefined })} className="size-4 accent-[#7955E9]" />}>
        {el.shadow && (
          <>
            <Row label="Colour"><ColorInput value={el.shadow.color} extra={brandColors} onChange={(c) => u.set({ shadow: { ...el.shadow!, color: c } })} /></Row>
            <Row label="Blur"><NumberInput label="Shadow blur" value={el.shadow.blur} min={0} max={200} onChange={(v) => u.set({ shadow: { ...el.shadow!, blur: v } })} /></Row>
            <Row label="Offset X"><NumberInput label="Shadow X" value={el.shadow.offsetX} onChange={(v) => u.set({ shadow: { ...el.shadow!, offsetX: v } })} /></Row>
            <Row label="Offset Y"><NumberInput label="Shadow Y" value={el.shadow.offsetY} onChange={(v) => u.set({ shadow: { ...el.shadow!, offsetY: v } })} /></Row>
          </>
        )}
      </Section>
      {el.type !== "icon" && (
        <Section title="Border" right={<input type="checkbox" aria-label="Border" checked={!!el.stroke && el.stroke.width > 0} onChange={(e) => u.set({ stroke: e.target.checked ? { color: "#101828", width: Math.max(2, Math.round(base * 0.01)) } : undefined })} className="size-4 accent-[#7955E9]" />}>
          {el.stroke && el.stroke.width > 0 && (
            <>
              <Row label="Colour"><ColorInput value={el.stroke.color} extra={brandColors} onChange={(c) => u.set({ stroke: { ...el.stroke!, color: c } })} /></Row>
              <Row label="Width"><NumberInput label="Border width" value={el.stroke.width} min={0} max={200} onChange={(v) => u.set({ stroke: { ...el.stroke!, width: v } })} /></Row>
            </>
          )}
        </Section>
      )}
    </>
  );
}

const ANIMS: Animation["type"][] = ["none", "fade", "slide-up", "slide-left", "zoom", "pop", "spin"];

function AnimationProps({ el }: { el: DesignElement }) {
  const u = useUpdate([el.id]);
  const a = el.animation ?? { type: "none" as const, delayMs: 0, durationMs: 700 };
  return (
    <Section title="Animation">
      <div className="grid grid-cols-4 gap-1">
        {ANIMS.map((t) => (
          <button key={t} type="button" onClick={() => u.set({ animation: t === "none" ? undefined : { ...a, type: t } })} className={`rounded-md border px-1 py-1.5 text-[11px] font-medium capitalize ${a.type === t ? "border-brand bg-brand/5 text-brand" : "border-line hover:border-ink/30"}`}>
            {t.replace("-", " ")}
          </button>
        ))}
      </div>
      {a.type !== "none" && (
        <>
          <Row label="Delay"><NumberInput label="Animation delay" value={a.delayMs / 1000} min={0} max={60} step={0.1} suffix="s" onChange={(v) => u.set({ animation: { ...a, delayMs: Math.round(v * 1000) } })} /></Row>
          <Row label="Duration"><NumberInput label="Animation duration" value={a.durationMs / 1000} min={0.05} max={60} step={0.1} suffix="s" onChange={(v) => u.set({ animation: { ...a, durationMs: Math.round(v * 1000) } })} /></Row>
        </>
      )}
    </Section>
  );
}

/* ---------- page ---------- */

function PageProps() {
  const doc = useEditor((s) => s.doc);
  const pageIndex = useEditor((s) => s.pageIndex);
  const bg = doc.pages[pageIndex].background;
  const { brandColors, openTab, ai, mode } = useEditorCtx();
  const st = useEditor.getState;
  const setBackground = useSetBackground();
  return (
    <>
      <div className="px-4 pt-4 text-sm font-semibold">Page {pageIndex + 1}</div>
      <Section title="Background">
        {bg.type === "image" ? (
          <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bg.src} alt="" className="h-24 w-full rounded-lg object-cover" />
            <Row label="Tint"><ColorInput value={bg.overlay ?? "#00000000"} onChange={(c) => st().setBackground({ ...bg, overlay: c })} /></Row>
            <button type="button" className="text-xs font-semibold text-coral" onClick={() => st().setBackground({ type: "solid", color: "#ffffff" })}>Remove image</button>
          </div>
        ) : (
          <FillEditor fill={bg} brandColors={brandColors} onChange={(f) => setBackground(f)} />
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => openTab("background")} className="flex-1 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand">More backgrounds</button>
          <button type="button" onClick={() => setBackground(bg, true)} className="flex-1 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand">Apply to all pages</button>
        </div>
      </Section>
      <Section title="Size">
        <p className="text-sm tabular-nums">{doc.width} × {doc.height} px</p>
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("np:resize"))} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand">
          <Maximize2 className="size-3.5" /> Magic resize
        </button>
      </Section>
      {mode === "design" && (
        <Section title="Earlier versions">
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("np:history"))} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand">
            <History className="size-3.5" /> Version history
          </button>
        </Section>
      )}
      {doc.durationMs != null && (
        <Section title="Video">
          <Row label="Length"><NumberInput label="Video length" value={doc.durationMs / 1000} min={1} max={60} step={0.5} suffix="s" onChange={(v) => st().commitDoc((d) => ({ ...d, durationMs: Math.round(v * 1000) }))} /></Row>
        </Section>
      )}
      <Section title="Tips">
        <ul className="list-disc space-y-1 pl-4 text-xs text-muted">
          <li>Double-click text to edit it on the canvas.</li>
          <li>Shift-click or drag a box to select several elements.</li>
          <li>Ctrl/⌘ + scroll to zoom. Arrow keys nudge.</li>
        </ul>
      </Section>
    </>
  );
}

/** A small group of icon buttons on one grey strip. */
function Seg({ children }: { children: React.ReactNode }) {
  return <div className="inline-flex shrink-0 gap-0.5 rounded-lg bg-ink/5 p-0.5 [&_[aria-pressed=true]]:bg-white [&_[aria-pressed=true]]:shadow-sm dark:[&_[aria-pressed=true]]:bg-white/10">{children}</div>;
}

/** Small label above a control. */
function MiniField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-1">
      <span className="mb-1 block text-[11px] text-muted">{label}</span>
      {children}
    </div>
  );
}

/** On/off switch with its label. */
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 text-left text-sm">
      <span className="text-ink/75">{label}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? "bg-brand" : "bg-ink/15"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
