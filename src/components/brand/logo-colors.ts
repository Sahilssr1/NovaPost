"use client";
import { contrast, INK } from "@/lib/brand";

/** The main colours of a logo, most used first (up to 5). White, near-white and see-through parts don't count. */
export async function logoColors(url: string): Promise<string[]> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = 120;
  const h = Math.min(400, Math.max(1, Math.round((w * (img.naturalHeight || w)) / (img.naturalWidth || w))));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return [];
  g.drawImage(img, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  const bins = new Map<number, { n: number; c: number[] }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200 || Math.min(data[i], data[i + 1], data[i + 2]) > 235) continue;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bin = bins.get(key) ?? { n: 0, c: [0, 0, 0] };
    bin.n++;
    for (let k = 0; k < 3; k++) bin.c[k] += data[i + k];
    bins.set(key, bin);
  }
  const all = [...bins.values()].map((x) => ({ n: x.n, c: x.c.map((v) => v / x.n) })).sort((a, b) => b.n - a.n);
  const total = all.reduce((s, x) => s + x.n, 0);
  const picked: { n: number; c: number[] }[] = [];
  // close colours (smooth edges, soft shading) belong to the strongest one nearby
  for (const x of all) {
    const near = picked.find((p) => Math.hypot(...p.c.map((v, i) => v - x.c[i])) < 60);
    if (near) near.n += x.n;
    else picked.push({ ...x });
  }
  return picked
    .filter((p) => p.n >= total * 0.03)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map((p) => `#${p.c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase());
}

/** The first of these colours that can be read on white (for a name on a white strip). */
export const nameColor = (colors: string[]) => colors.find((c) => contrast(c, "#FFFFFF") >= 4.5) ?? INK;
