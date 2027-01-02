import ort from "onnxruntime-node";
import sharp from "sharp";

/**
 * The part that needs much memory: loads the model and cuts out one picture at a time. server.mjs runs it as a separate
 * process, so it can be stopped when nobody uses it and a crash here never takes the queue down.
 */
const SIZE = 1024; // what the model (IS-Net general use) expects
const MAX_SIDE = Number(process.env.MAX_SIDE || 2400); // bigger photos are made smaller
sharp.cache(false);
sharp.concurrency(1);

const session = await ort.InferenceSession.create(process.env.MODEL_FILE || "model.onnx", {
  executionProviders: ["cpu"],
  intraOpNumThreads: Number(process.env.THREADS || 1),
  interOpNumThreads: 1,
  executionMode: "sequential",
  enableCpuMemArena: false, // gives memory back after each picture
  enableMemPattern: false,
});

/** Gives a WebP of the same shape with a transparent background. */
export async function cut(input) {
  const { data: rgb, info } = await sharp(input, { limitInputPixels: 50_000_000, failOn: "error" })
    .rotate() // phone photos: turn them the way they were taken
    .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const small = await sharp(rgb, { raw: info }).resize(SIZE, SIZE, { fit: "fill" }).raw().toBuffer();

  const n = SIZE * SIZE;
  const x = new Float32Array(3 * n);
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) x[c * n + i] = small[i * 3 + c] / 255 - 0.5;
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, SIZE, SIZE]) }, [session.outputNames[0]]);
  const p = out[session.outputNames[0]].data;

  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) {
    if (p[i] < lo) lo = p[i];
    if (p[i] > hi) hi = p[i];
  }
  // nothing stands out from the background: better no result than an empty picture
  if (!(hi > 0.5)) return null;
  const mask = Buffer.alloc(n);
  for (let i = 0; i < n; i++) mask[i] = Math.round(((p[i] - lo) / (hi - lo)) * 255);
  const alpha = await sharp(mask, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(width, height, { fit: "fill", kernel: "lanczos3" }).extractChannel(0).raw().toBuffer();

  const data = await sharp(rgb, { raw: info }).joinChannel(alpha, { raw: { width, height, channels: 1 } }).webp({ quality: 90, alphaQuality: 100, effort: 3 }).toBuffer();
  return { data, width, height };
}

if (process.send) {
  process.on("message", async ({ id, input }) => {
    try {
      const r = await cut(Buffer.from(input));
      process.send({ id, ...(r ?? { empty: true }) });
    } catch (e) {
      process.send({ id, error: String(e?.message ?? e) });
    }
  });
  process.on("disconnect", () => process.exit(0));
  process.send({ ready: true });
}
