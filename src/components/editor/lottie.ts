"use client";
import type { AnimationItem } from "lottie-web";
import type { DesignElement, ImageElement } from "@/lib/design/types";
import { buildPackLottie } from "@/lib/design/lottie-pack";
import { useEditor } from "./store";

/**
 * Lottie animated stickers. The player draws any moment of the animation into
 * its own canvas, which Konva shows as an image. Time comes from the editor's
 * playTime during preview / MP4 export, or the wall clock while editing.
 * Uses lottie-web's "light canvas" build (no expressions, so no eval).
 */
export type LottieSpec = { pack?: string; src?: string; color?: string; speed?: number };

type LottieLib = typeof import("lottie-web").default;
let lib: Promise<LottieLib> | null = null;
const loadLib = () => (lib ??= import("lottie-web/build/player/lottie_light_canvas").then((m) => (m.default ?? m) as unknown as LottieLib));

const remote = new Map<string, Promise<object | null>>();

async function lottieData(spec: LottieSpec): Promise<object | null> {
  if (spec.pack) return buildPackLottie(spec.pack, spec.color);
  if (!spec.src) return null;
  if (!remote.has(spec.src)) {
    remote.set(
      spec.src,
      fetch(spec.src)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  const data = await remote.get(spec.src)!;
  return data ? structuredClone(data) : null;
}

export type LottiePlayer = {
  canvas: HTMLCanvasElement;
  /** draw the frame for time t (ms); loops */
  draw(tMs: number): void;
  durationMs: number;
  destroy(): void;
};

export async function createPlayer(spec: LottieSpec, maxPx = 512): Promise<LottiePlayer | null> {
  const data = (await lottieData(spec)) as { w?: number; h?: number; fr?: number; ip?: number; op?: number } | null;
  if (!data || !data.w || !data.h) return null;
  const L = await loadLib();
  const k = maxPx / Math.max(data.w, data.h); // vectors: scale up or down freely
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(data.w * k));
  canvas.height = Math.max(1, Math.round(data.h * k));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const anim: AnimationItem = L.loadAnimation({
    renderer: "canvas",
    loop: true,
    autoplay: false,
    animationData: data,
    rendererSettings: { context: ctx, clearCanvas: true, preserveAspectRatio: "xMidYMid meet", dpr: 1 },
  } as Parameters<LottieLib["loadAnimation"]>[0]);
  if (!anim.isLoaded) await new Promise<void>((r) => anim.addEventListener("DOMLoaded", () => r()));
  // no anim.resize(): resizing resets the canvas state and Lottie would then paint unchanged shapes black
  const frames = Math.max(1, anim.totalFrames);
  const fr = data.fr ?? 30;
  const speed = spec.speed ?? 1;
  let lastFrame = -1;
  return {
    canvas,
    durationMs: (frames / fr) * 1000,
    draw(tMs) {
      const f = (((tMs / 1000) * fr * speed) % frames + frames) % frames;
      if (Math.abs(f - lastFrame) < 0.01) return;
      lastFrame = f;
      anim.goToAndStop(f, true);
    },
    destroy() {
      anim.destroy();
    },
  };
}

/** A still frame as a small PNG data URL (used as the poster in previews, thumbnails and PNG downloads before playback). */
export async function lottiePoster(spec: LottieSpec, at = 0.45, px = 256): Promise<string | null> {
  const p = await createPlayer(spec, px);
  if (!p) return null;
  p.draw(p.durationMs * at);
  const url = p.canvas.toDataURL("image/png");
  p.destroy();
  return url;
}

/** Changes an animated sticker's colour or speed, together with its still picture. The last of several quick changes wins. */
let turn = 0;
export async function recolourSticker(el: Pick<ImageElement, "id"> & { lottie?: LottieSpec }, patch: Partial<LottieSpec>) {
  const mine = ++turn;
  const next = { ...el.lottie, ...patch };
  const poster = await lottiePoster(next);
  if (mine !== turn) return;
  const s = useEditor.getState();
  s.merging("sticker", () => s.updateElements([el.id], { lottie: next, ...(poster ? { src: poster } : {}) } as Partial<DesignElement>));
}
