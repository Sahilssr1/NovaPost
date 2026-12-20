/**
 * Photo frames: shapes a photo is cut to (circle, heart, arch, diya flame…).
 * An image element with `frame: "<key>"` is clipped to that shape, stretched to the element box.
 * Paths live in a 100 × 100 box and use only absolute M / L / C / Z commands, so they scale to any
 * box by multiplying x and y numbers (works the same on the canvas, in downloads and in SVG previews).
 */

const K = 0.5523; // circle-by-bezier constant

const n = (v: number) => Math.round(v * 100) / 100;

/** ellipse inside (x, y, w, h) as 4 curves */
function ellipse(x: number, y: number, w: number, h: number) {
  const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry, kx = rx * K, ky = ry * K;
  return [
    `M${n(cx)} ${n(y)}`,
    `C${n(cx + kx)} ${n(y)} ${n(x + w)} ${n(cy - ky)} ${n(x + w)} ${n(cy)}`,
    `C${n(x + w)} ${n(cy + ky)} ${n(cx + kx)} ${n(y + h)} ${n(cx)} ${n(y + h)}`,
    `C${n(cx - kx)} ${n(y + h)} ${n(x)} ${n(cy + ky)} ${n(x)} ${n(cy)}`,
    `C${n(x)} ${n(cy - ky)} ${n(cx - kx)} ${n(y)} ${n(cx)} ${n(y)}Z`,
  ].join("");
}

/** rounded rectangle 0..100 with corner radius r */
function rounded(r: number) {
  const k = r * (1 - K);
  return `M${r} 0L${100 - r} 0C${100 - k} 0 100 ${k} 100 ${r}L100 ${100 - r}C100 ${100 - k} ${100 - k} 100 ${100 - r} 100L${r} 100C${k} 100 0 ${100 - k} 0 ${100 - r}L0 ${r}C0 ${k} ${k} 0 ${r} 0Z`;
}

/** regular polygon / star points around the centre */
function radial(count: number, inner: number | null, startDeg = -90) {
  const pts: string[] = [];
  const steps = inner == null ? count : count * 2;
  for (let i = 0; i < steps; i++) {
    const r = inner != null && i % 2 ? 50 * inner : 50;
    const a = ((startDeg + (360 / steps) * i) * Math.PI) / 180;
    pts.push(`${n(50 + r * Math.cos(a))} ${n(50 + r * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
}

/** circle with a scalloped (flower / mandala) edge */
function scallop(count: number) {
  const r = 44, bump = 6.5;
  let d = "";
  for (let i = 0; i < count; i++) {
    const a0 = (i / count) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / count) * Math.PI * 2 - Math.PI / 2;
    const am = (a0 + a1) / 2;
    const p0 = [50 + r * Math.cos(a0), 50 + r * Math.sin(a0)];
    const p1 = [50 + r * Math.cos(a1), 50 + r * Math.sin(a1)];
    const o = r + bump * 2.1;
    const c0 = [50 + o * Math.cos(am - 0.12), 50 + o * Math.sin(am - 0.12)];
    const c1 = [50 + o * Math.cos(am + 0.12), 50 + o * Math.sin(am + 0.12)];
    d += `${i === 0 ? `M${n(p0[0])} ${n(p0[1])}` : ""}C${n(c0[0])} ${n(c0[1])} ${n(c1[0])} ${n(c1[1])} ${n(p1[0])} ${n(p1[1])}`;
  }
  return `${d}Z`;
}

export type FrameDef = { key: string; label: string; d: string };

export const FRAMES: FrameDef[] = [
  { key: "circle", label: "Circle", d: ellipse(0, 0, 100, 100) },
  { key: "rounded", label: "Rounded", d: rounded(16) },
  { key: "arch", label: "Arch", d: `M0 100L0 50C0 ${n(50 - 50 * K)} ${n(50 - 50 * K)} 0 50 0C${n(50 + 50 * K)} 0 100 ${n(50 - 50 * K)} 100 50L100 100Z` },
  { key: "mehrab", label: "Mehrab", d: "M0 100L0 42C0 26 18 18 33 11C42 7 47 3 50 0C53 3 58 7 67 11C82 18 100 26 100 42L100 100Z" },
  { key: "heart", label: "Heart", d: "M50 96C22 76 0 58 0 32C0 14 13 2 28 2C38 2 46 8 50 17C54 8 62 2 72 2C87 2 100 14 100 32C100 58 78 76 50 96Z" },
  { key: "diya", label: "Diya flame", d: "M50 0C64 22 90 44 90 66C90 86 72 100 50 100C28 100 10 86 10 66C10 44 36 22 50 0Z" },
  { key: "flower", label: "Flower", d: scallop(12) },
  { key: "star", label: "Star", d: radial(5, 0.5) },
  { key: "hexagon", label: "Hexagon", d: radial(6, null, 0) },
  { key: "diamond", label: "Diamond", d: "M50 0L100 50L50 100L0 50Z" },
  { key: "pebble", label: "Pebble", d: "M52 2C78 2 98 20 98 48C98 78 78 98 48 98C20 98 2 80 2 52C2 24 24 2 52 2Z" },
  { key: "badge", label: "Badge", d: radial(16, 0.88) },
];

const BY_KEY = new Map(FRAMES.map((f) => [f.key, f]));
export const frameDef = (key?: string | null) => (key ? BY_KEY.get(key) : undefined);

/** the frame's path scaled to a w × h box (null when there is no such frame) */
export function framePath(key: string | null | undefined, w: number, h: number): string | null {
  const f = frameDef(key);
  if (!f) return null;
  const sx = w / 100, sy = h / 100;
  let i = 0;
  return f.d.replace(/-?\d*\.?\d+/g, (num) => String(n(Number(num) * (i++ % 2 === 0 ? sx : sy))));
}

/** what an empty frame shows until a photo is added: soft gradient + picture icon */
export const FRAME_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EEE9FD"/><stop offset="1" stop-color="#D9D0FA"/></linearGradient></defs><rect width="800" height="800" fill="url(#g)"/><g fill="none" stroke="#7955E9" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" opacity=".55"><rect x="285" y="305" width="230" height="190" rx="30"/><circle cx="345" cy="365" r="22"/><path d="M290 470l70-70 50 50 40-35 65 60"/></g></svg>`,
  );
