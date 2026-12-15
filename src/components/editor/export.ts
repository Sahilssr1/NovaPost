"use client";
import { useEditor } from "./store";
import { editorRuntime } from "./Canvas";
import { docDuration, nextFrame, preloadPage } from "./render-utils";

export type ExportFormat = "PNG" | "JPG" | "PDF" | "WEBM";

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
    return stage.toDataURL({ x, y, width: doc.width * zoom, height: doc.height * zoom, pixelRatio: scale / zoom, mimeType: mime, quality: 0.92 });
  } finally {
    hidden.forEach((n) => n.visible(true));
  }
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

export async function exportDesign(opts: { title: string; format: ExportFormat; scale: number; pages: "current" | "all"; transparent?: boolean; onProgress?: (p: number) => void }) {
  const st = useEditor.getState();
  const startPage = st.pageIndex;
  const selected = st.selected;
  st.select([]);
  st.setEditingText(null);
  st.setExporting(true);
  try {
    const name = safeName(opts.title);
    const indices = opts.pages === "all" ? st.doc.pages.map((_, i) => i) : [startPage];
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
      return;
    }
    const mime = opts.format === "PNG" ? "image/png" : "image/jpeg";
    for (let k = 0; k < indices.length; k++) {
      const url = await capturePage(indices[k], opts.scale, mime, opts.format === "PNG" && !!opts.transparent);
      download(url, `${name}${indices.length > 1 ? `-${k + 1}` : ""}.${opts.format === "PNG" ? "png" : "jpg"}`);
      opts.onProgress?.((k + 1) / indices.length);
      if (indices.length > 1) await new Promise((r) => setTimeout(r, 350)); // browsers throttle rapid downloads
    }
  } finally {
    const s = useEditor.getState();
    s.setExporting(false);
    s.setPage(startPage);
    s.select(selected);
  }
}

/** Small JPEG of page 1 for dashboards. */
export async function captureThumbnail(maxWidth = 480): Promise<string | null> {
  const s = useEditor.getState();
  if (!editorRuntime.stage || s.playTime != null) return null;
  if (s.pageIndex !== 0) return null; // only snapshot while the first page is on screen (no flicker)
  const ui = editorRuntime.uiLayer;
  ui?.visible(false);
  try {
    const { doc, zoom } = s;
    const { x, y } = editorRuntime.origin;
    const target = Math.min(maxWidth, doc.width);
    return editorRuntime.stage.toDataURL({ x, y, width: doc.width * zoom, height: doc.height * zoom, pixelRatio: target / (doc.width * zoom), mimeType: "image/jpeg", quality: 0.8 });
  } catch {
    return null;
  } finally {
    ui?.visible(true);
  }
}

export function videoSupported() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
}

/** Plays the first page's animations in real time and records it with MediaRecorder (WebM). */
async function recordVideo(name: string, onProgress?: (p: number) => void) {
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
}
