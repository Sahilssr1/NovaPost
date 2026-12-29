"use client";
import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter,
  BringToFront, ChevronDown, ChevronUp, SendToBack,
} from "lucide-react";
import { cn } from "@/lib/client";
import { alignPatches, blocksOf, spreadPatches, type AlignHow } from "./geometry";
import { IconBtn } from "./controls";
import { selectedElements, useEditor } from "./store";

/* Lining up, spacing and layer order: the same buttons in the right panel and in the toolbar on the element. */

const apply = (pos: Map<string, { x: number; y: number }>) => useEditor.getState().updateElements([...pos.keys()], (e) => pos.get(e.id) ?? {});
const free = () => selectedElements().filter((e) => !e.locked);

const WAYS: { how: AlignHow; page: string; each: string; icon: typeof AlignStartVertical }[] = [
  { how: "left", page: "Align left", each: "Align left edges", icon: AlignStartVertical },
  { how: "hcenter", page: "Align centre", each: "Align centres", icon: AlignCenterVertical },
  { how: "right", page: "Align right", each: "Align right edges", icon: AlignEndVertical },
  { how: "top", page: "Align top", each: "Align top edges", icon: AlignStartHorizontal },
  { how: "vcenter", page: "Align middle", each: "Align middles", icon: AlignCenterHorizontal },
  { how: "bottom", page: "Align bottom", each: "Align bottom edges", icon: AlignEndHorizontal },
];

/** Six buttons: line the selection up with the page, or its parts with each other. */
export function AlignButtons({ to }: { to: "page" | "selection" }) {
  return (
    <div className="grid grid-cols-6 gap-0.5">
      {WAYS.map((w) => (
        <IconBtn key={w.how} label={to === "page" ? `${w.page} on the page` : w.each} onClick={() => apply(alignPatches(free(), useEditor.getState().doc, w.how, to))}>
          <w.icon className="size-4" />
        </IconBtn>
      ))}
    </div>
  );
}

const wide = "flex items-center justify-center gap-1.5 rounded-lg border border-line py-2 text-xs font-semibold hover:border-brand disabled:pointer-events-none disabled:opacity-40";

/** The same gap between three or more things. */
export function SpreadButtons({ count }: { count: number }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={count < 3} onClick={() => apply(spreadPatches(free(), "x"))} className={wide}><AlignHorizontalDistributeCenter className="size-4" /> Space evenly ↔</button>
        <button type="button" disabled={count < 3} onClick={() => apply(spreadPatches(free(), "y"))} className={wide}><AlignVerticalDistributeCenter className="size-4" /> Space evenly ↕</button>
      </div>
      {count < 3 && <p className="text-xs text-muted">Select 3 or more things to space them evenly.</p>}
    </div>
  );
}
/** how many separate things (a group counts as one) are selected */
export const blockCount = (els: Parameters<typeof blocksOf>[0]) => blocksOf(els).length;

const LAYER = [
  { dir: "forward", label: "Forward", keys: "Ctrl+]", icon: ChevronUp },
  { dir: "backward", label: "Backward", keys: "Ctrl+[", icon: ChevronDown },
  { dir: "front", label: "To front", keys: "Ctrl+Shift+]", icon: BringToFront },
  { dir: "back", label: "To back", keys: "Ctrl+Shift+[", icon: SendToBack },
] as const;

export function LayerButtons({ words }: { words?: boolean }) {
  const go = (dir: (typeof LAYER)[number]["dir"]) => useEditor.getState().reorder(dir);
  if (!words) return LAYER.map((l) => <IconBtn key={l.dir} label={`${l.label} (${l.keys})`} onClick={() => go(l.dir)}><l.icon className="size-4" /></IconBtn>);
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {LAYER.map((l) => (
        <button key={l.dir} type="button" title={l.keys} onClick={() => go(l.dir)} className={cn(wide, "justify-start px-2.5")}><l.icon className="size-4" /> {l.label}</button>
      ))}
    </div>
  );
}
