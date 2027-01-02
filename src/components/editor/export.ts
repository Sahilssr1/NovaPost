"use client";
import { useEditor } from "./store";
import { editorRuntime } from "./runtime";
import { docDuration, nextFrame, preloadPage } from "./render-utils";

export type ExportFormat = "PNG" | "JPG" | "PDF" | "MP4" | "WEBM";
export const isVideoFormat = (f: string) => f === "MP4" || f === "WEBM";

/** Renders one page to a data URL at `scale` × the design's pixel size. */
async function capturePage(index: number, scale: number, mime: "image/png" | "image/jpeg", transparent = false): Promise<string> {
  const s = useEditor.getState();
  if (s.pageIndex !== index) s.setPage(index);
  await preloadPage(useEditor.getState().doc.pages[index]);
  await nextFrame();
  await nextFrame();
  const stage = editorRuntime.stage;
  if (!stage) throw new Error("Canvas not ready");
  const { doc, zoom } = useEditor.getState();
  const { x, y } = editorRuntime.origin;
  // transparent PNG: hide the white paper and the page background while capturing
  const hidden = transparent ? stage.find(".page-bg, .page-paper").filter((n) => n.visible()) : [];
  hidden.forEach((n) => n.visible(false));
  try {
    const canvas = stage.toCanvas({ x, y, width: doc.width * zoom, height: doc.height * zoom, pixelRatio: scale / zoom });
    return exactSize(canvas, Math.round(doc.width * scale), Math.round(doc.height * scale)).toDataURL(mime, 0.92);
  } finally {
    hidden.forEach((n) => n.visible(true));
  }
}

/**
 * The capture size comes from the on-screen zoom, so rounding can leave it a pixel short
 * (1080 × 1919 instead of 1080 × 1920). Redraws onto a canvas of the exact size when needed.
 */
function exactSize(src: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  if (src.width === w && src.height === h) return src;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return src;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  return out;
}

function download(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const safeName = (t: string) => t.replace(/[^\p{L}\p{N}\-_ ]+/gu, "").trim().replace(/\s+/g, "-").slice(0, 60) || "design";

/** Downloads the design and returns the files it saved (so they can be shared straight after). */
export async function exportDesign(opts: { title: string; format: ExportFormat; scale: number; pages: "current" | "all"; transparent?: boolean; onProgress?: (p: number) => void }): Promise<File[]> {
  const st = useEditor.getState();
  const startPage = st.pageIndex;
  const selected = st.selected;
  st.select([]);
  st.setEditingText(null);
  st.setExporting(true);
  try {
    const name = safeName(opts.title);
    const indices = opts.pages === "all" ? st.doc.pages.map((_, i) => i) : [startPage];
    if (opts.format === "MP4") return await encodeMp4(name, opts.onProgress);
    if (opts.format === "WEBM") return await recordVideo(name, opts.onProgress);
    if (opts.format === "PDF") {
      const { jsPDF } = await import("jspdf");
      const { width, height } = st.doc;
      const orientation = width >= height ? "landscape" : "portrait";
      const pdf = new jsPDF({ orientation, unit: "px", format: [width, height], hotfixes: ["px_scaling"], compress: true });
      for (let k = 0; k < indices.length; k++) {
        const url = await capturePage(indices[k], opts.scale, "image/jpeg");
        if (k > 0) pdf.addPage([width, height], orientation);
        pdf.addImage(url, "JPEG", 0, 0, width, height, undefined, "FAST");
        opts.onProgress?.((k + 1) / indices.length);
      }
      pdf.save(`${name}.pdf`);
      return [];
    }
    const mime = opts.format === "PNG" ? "image/png" : "image/jpeg";
    const files: File[] = [];
    for (let k = 0; k < indices.length; k++) {
      const url = await capturePage(indices[k], opts.scale, mime, opts.format === "PNG" && !!opts.transparent);
      const file = `${name}${indices.length > 1 ? `-${k + 1}` : ""}.${opts.format === "PNG" ? "png" : "jpg"}`;
      download(url, file);
      files.push(new File([await (await fetch(url)).blob()], file, { type: mime }));
      opts.onProgress?.((k + 1) / indices.length);
      if (indices.length > 1) await new Promise((r) => setTimeout(r, 350)); // browsers throttle rapid downloads
    }
    return files;
  } finally {
    const s = useEditor.getState();
    s.setExporting(false);
    s.setPage(startPage);
    s.select(selected);
  }
}

/** Pictures of the open page that are still loading (drawn as a grey box until they arrive). */
const stillLoading = () => editorRuntime.stage?.find(".loading") ?? [];

/**
 * Small JPEG of page 1 for dashboards. Waits a moment for pictures that are still loading, so their grey boxes don't end
 * up in it; one that never loads is left out.
 */
export async function captureThumbnail(maxWidth = 480): Promise<string | null> {
  const id = useEditor.getState().docId;
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 8000))]);
  for (let i = 0; i < 32 && stillLoading().length; i++) await new Promise((r) => setTimeout(r, 250));
  const s = useEditor.getState();
  if (!editorRuntime.stage || s.docId !== id || s.playTime != null) return null;
  if (s.pageIndex !== 0) return null; // only snapshot while the first page is on screen (no flicker)
  const ui = editorRuntime.uiLayer;
  const grey = stillLoading();
  ui?.visible(false);
  grey.forEach((n) => n.visible(false));
  try {
    const { doc, zoom } = s;
    const { x, y } = editorRuntime.origin;
    const target = Math.min(maxWidth, doc.width);
    return editorRuntime.stage.toDataURL({ x, y, width: doc.width * zoom, height: doc.height * zoom, pixelRatio: target / (doc.width * zoom), mimeType: "image/jpeg", quality: 0.8 });
  } catch {
    return null;
  } finally {
    grey.forEach((n) => n.visible(true));
    ui?.visible(true);
  }
}

export function videoSupported() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
}

/** Plays the first page's animations in real time and records it with MediaRecorder (WebM). */
async function recordVideo(name: string, onProgress?: (p: number) => void): Promise<File[]> {
  if (!videoSupported()) throw new Error("Your browser can't record video. Try Chrome, Edge or Firefox.");
  const s = useEditor.getState();
  s.setPage(0);
  const { doc } = useEditor.getState();
  const prevZoom = s.zoom;
  // render at (up to) full resolution so the recording is sharp
  const outW = Math.min(1080, doc.width);
  const outH = Math.round((outW / doc.width) * doc.height);
  const pr = editorRuntime.contentLayer?.getCanvas().getPixelRatio() ?? 1;
  s.setZoom(outW / doc.width / pr);
  await preloadPage(doc.pages[0]);
  s.setPlayTime(0);
  await nextFrame();
  await nextFrame();

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext("2d")!;
  const stream = out.captureStream(30);
  const type = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "video/webm";
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  const duration = docDuration(doc);

  const draw = () => {
    const layer = editorRuntime.contentLayer;
    if (!layer) return;
    const src = layer.getCanvas()._canvas as HTMLCanvasElement;
    const p = layer.getCanvas().getPixelRatio();
    const z = useEditor.getState().zoom;
    const { x, y } = editorRuntime.origin;
    ctx.drawImage(src, x * p, y * p, doc.width * z * p, doc.height * z * p, 0, 0, outW, outH);
  };

  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const t = performance.now() - t0;
      useEditor.getState().setPlayTime(Math.min(t, duration));
      requestAnimationFrame(() => {
        draw();
        onProgress?.(Math.min(1, t / duration));
        if (t < duration) requestAnimationFrame(tick);
        else resolve();
      });
    };
    tick();
  });
  rec.stop();
  await done;
  useEditor.getState().setPlayTime(null);
  useEditor.getState().setZoom(prevZoom);
  const blob = new Blob(chunks, { type: "video/webm" });
  const url = URL.createObjectURL(blob);
  download(url, `${name}.webm`);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return [new File([blob], `${name}.webm`, { type: "video/webm" })];
}

/* ───────────── MP4 (H.264) ─────────────
 * Renders the animation frame by frame (not in real time) and encodes it with
 * the browser's WebCodecs H.264 encoder into a "fast start" MP4: constant
 * 30 fps, even dimensions, plays on WhatsApp, Instagram, iPhone and Android.
 */
const MP4_FPS = 30;
let mp4Check: Promise<boolean> | null = null;

/** Output size for videos: up to 1080 px wide, both sides even (H.264 needs that). */
function videoSize(w: number, h: number) {
  const outW = Math.min(1080, w) & ~1;
  const outH = Math.round((outW / w) * h) & ~1;
  return { outW, outH };
}

/** True when this browser can encode H.264 MP4 (Chrome, Edge, Safari 16.4+, recent Firefox). */
export function mp4Supported(): Promise<boolean> {
  if (typeof window === "undefined" || typeof VideoEncoder === "undefined") return Promise.resolve(false);
  mp4Check ??= import("mediabunny")
    .then(({ canEncodeVideo }) => canEncodeVideo("avc", { width: 1080, height: 1920 }))
    .catch(() => false);
  return mp4Check;
}

async function encodeMp4(name: string, onProgress?: (p: number) => void): Promise<File[]> {
  if (!(await mp4Supported())) throw new Error("This browser can't make MP4 videos. Please use Chrome, Edge or Safari.");
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_HIGH } = await import("mediabunny");
  const s = useEditor.getState();
  s.setPage(0);
  const { doc } = useEditor.getState();
  const prevZoom = s.zoom;
  const { outW, outH } = videoSize(doc.width, doc.height);
  const pr = editorRuntime.contentLayer?.getCanvas().getPixelRatio() ?? 1;

  try {
    s.setZoom(outW / doc.width / pr);
    await preloadPage(doc.pages[0]);

    const out = document.createElement("canvas");
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext("2d")!;
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const source = new CanvasSource(out, { codec: "avc", bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
    output.addVideoTrack(source, { frameRate: MP4_FPS });
    await output.start();

    const duration = docDuration(doc);
    const frames = Math.max(1, Math.ceil((duration / 1000) * MP4_FPS));
    for (let i = 0; i < frames; i++) {
      useEditor.getState().setPlayTime(Math.min((i * 1000) / MP4_FPS, duration));
      await nextFrame();
      const layer = editorRuntime.contentLayer;
      if (!layer) throw new Error("Canvas not ready");
      const src = layer.getCanvas()._canvas as HTMLCanvasElement;
      const p = layer.getCanvas().getPixelRatio();
      const z = useEditor.getState().zoom;
      const { x, y } = editorRuntime.origin;
      ctx.fillStyle = "#ffffff"; // MP4 has no transparency
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(src, x * p, y * p, doc.width * z * p, doc.height * z * p, 0, 0, outW, outH);
      await source.add(i / MP4_FPS, 1 / MP4_FPS);
      onProgress?.(((i + 1) / frames) * 0.97);
    }
    await output.finalize();
    const buf = (output.target as InstanceType<typeof BufferTarget>).buffer;
    if (!buf) throw new Error("The video could not be created. Please try again.");
    const url = URL.createObjectURL(new Blob([buf], { type: "video/mp4" }));
    download(url, `${name}.mp4`);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    onProgress?.(1);
    return [new File([buf], `${name}.mp4`, { type: "video/mp4" })];
  } finally {
    useEditor.getState().setPlayTime(null);
    useEditor.getState().setZoom(prevZoom);
  }
}
