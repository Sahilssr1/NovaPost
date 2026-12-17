/**
 * Original vector motifs (drawn for Kalavix) in a 100×100 box. Each layer
 * becomes an editable path shape, so users can recolour or delete parts.
 */
type Layer = { path: string; color?: string; opacity?: number };
export type Motif = { name: string; box: number; layers: Layer[] };

const f = (n: number) => Math.round(n * 100) / 100;

export function circle(cx: number, cy: number, r: number) {
  return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
}

export function star(cx: number, cy: number, outer: number, inner: number, n: number, rot = -90) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
}

function rotatePt(x: number, y: number, cx: number, cy: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [f(cx + dx * Math.cos(a) - dy * Math.sin(a)), f(cy + dx * Math.sin(a) + dy * Math.cos(a))];
}

/** petal from (cx,cy) pointing up with given length/width, rotated */
function petal(cx: number, cy: number, len: number, w: number, deg: number) {
  const p = (x: number, y: number) => rotatePt(x, y, cx, cy, deg).join(" ");
  return `M${p(cx, cy)}C${p(cx - w, cy - len * 0.35)} ${p(cx - w * 0.7, cy - len * 0.8)} ${p(cx, cy - len)}C${p(cx + w * 0.7, cy - len * 0.8)} ${p(cx + w, cy - len * 0.35)} ${p(cx, cy)}Z`;
}

function blob(cx: number, cy: number, r: number, seed: number) {
  const n = 9;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.72 + 0.28 * Math.abs(Math.sin(seed * 3.7 + i * 1.9));
    pts.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k]);
  }
  let d = `M${f((pts[0][0] + pts[n - 1][0]) / 2)} ${f((pts[0][1] + pts[n - 1][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`;
  }
  return d + "Z";
}

const ring = (cx: number, cy: number, r: number, count: number, dot: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return circle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, dot);
  }).join("");

const MOTIFS_RAW = {
  diya: {
    name: "Diya",
    box: 100,
    layers: [
      { path: "M8 58Q50 104 92 58Q50 70 8 58Z" },
      { path: "M14 58Q50 66 86 58Q50 52 14 58Z", color: "#FFE9A8" },
      { path: "M50 8C64 26 64 42 50 52C36 42 36 26 50 8Z", color: "#FF8A1F" },
      { path: "M50 24C57 33 57 42 50 48C43 42 43 33 50 24Z", color: "#FFE14D" },
    ],
  },
  moon: {
    name: "Crescent",
    box: 100,
    layers: [
      { path: "M58 8A42 42 0 1 0 92 72A34 34 0 1 1 58 8Z" },
      { path: star(74, 30, 11, 4.5, 5) },
      { path: star(86, 52, 5, 2, 5), opacity: 0.8 },
    ],
  },
  lotus: {
    name: "Lotus",
    box: 100,
    layers: [
      { path: [-70, -35, 35, 70].map((d) => petal(50, 78, 46, 14, d)).join(""), opacity: 0.75 },
      { path: petal(50, 78, 60, 16, 0) + petal(50, 78, 52, 15, -18) + petal(50, 78, 52, 15, 18) },
      { path: "M18 80Q50 92 82 80Q50 86 18 80Z", opacity: 0.9 },
    ],
  },
  kite: {
    name: "Kite",
    box: 100,
    layers: [
      { path: "M50 4L82 40L50 76L18 40Z" },
      { path: "M50 4L82 40L50 40Z", color: "#FFFFFF", opacity: 0.35 },
      { path: "M50 76C46 84 56 86 52 92C49 96 56 98 54 100L52 100C53 97 47 95 50 91C54 86 44 84 48 76Z", opacity: 0.9 },
    ],
  },
  tree: {
    name: "Festive tree",
    box: 100,
    layers: [
      { path: "M50 14L76 46H24ZM50 32L82 68H18ZM50 52L88 90H12Z" },
      { path: "M44 90H56V99H44Z", color: "#7A4A1F" },
      { path: star(50, 12, 11, 4.5, 5), color: "#FFD447" },
      { path: circle(40, 60, 3) + circle(60, 74, 3) + circle(36, 82, 3) + circle(62, 44, 2.5), color: "#FFD447" },
    ],
  },
  tiranga: {
    name: "Tiranga",
    box: 100,
    layers: [
      { path: "M6 22Q28 14 50 22T94 22V40Q72 32 50 40T6 40Z", color: "#FF7F1F" },
      { path: "M6 40Q28 32 50 40T94 40V58Q72 50 50 58T6 58Z", color: "#FFFFFF" },
      { path: "M6 58Q28 50 50 58T94 58V76Q72 68 50 76T6 76Z", color: "#138808" },
      { path: circle(50, 49, 7) + "M50 44a5 5 0 1 0 0.01 0Z", color: "#0B1F5C" },
    ],
  },
  splash: {
    name: "Colour splash",
    box: 100,
    layers: [
      { path: blob(34, 38, 26, 1), color: "#FF3D8B" },
      { path: blob(66, 34, 22, 2), color: "#FFE14D" },
      { path: blob(58, 66, 26, 3), color: "#21D4C4" },
      { path: blob(30, 70, 16, 4), color: "#7B2FF7" },
      { path: circle(84, 70, 5) + circle(14, 20, 4) + circle(88, 14, 3), color: "#FF665A" },
    ],
  },
  mandala: {
    name: "Rangoli",
    box: 100,
    layers: [
      { path: Array.from({ length: 12 }, (_, i) => petal(50, 50, 46, 9, i * 30)).join(""), opacity: 0.9 },
      { path: Array.from({ length: 8 }, (_, i) => petal(50, 50, 30, 8, i * 45 + 22.5)).join(""), color: "#FFFFFF", opacity: 0.45 },
      { path: circle(50, 50, 12) },
      { path: ring(50, 50, 20, 12, 1.8), color: "#FFFFFF", opacity: 0.9 },
    ],
  },
  gift: {
    name: "Gift",
    box: 100,
    layers: [
      { path: "M14 44H86V92H14Z" },
      { path: "M8 30H92V46H8Z" },
      { path: "M44 30H56V92H44Z", color: "#FFFFFF", opacity: 0.8 },
      { path: "M50 30C40 10 18 14 28 26C32 30 42 30 50 30ZM50 30C60 10 82 14 72 26C68 30 58 30 50 30Z", color: "#FFFFFF", opacity: 0.85 },
    ],
  },
  heart: {
    name: "Heart",
    box: 100,
    layers: [{ path: "M50 88C20 66 6 50 6 32C6 18 17 8 30 8C39 8 46 13 50 20C54 13 61 8 70 8C83 8 94 18 94 32C94 50 80 66 50 88Z" }],
  },
  sun: {
    name: "Sun",
    box: 100,
    layers: [{ path: star(50, 50, 48, 34, 16), opacity: 0.6 }, { path: circle(50, 50, 28) }],
  },
  wheat: {
    name: "Harvest",
    box: 100,
    layers: [
      { path: "M49 30H51V98H49Z" },
      { path: [0, 1, 2, 3, 4].flatMap((i) => [petal(50, 40 + i * 11, 16, 5, -40), petal(50, 40 + i * 11, 16, 5, 40)]).join("") + petal(50, 34, 22, 5, 0) },
    ],
  },
  confetti: {
    name: "Confetti",
    box: 100,
    layers: [
      { path: Array.from({ length: 9 }, (_, i) => circle(((i * 37) % 90) + 5, ((i * 53) % 90) + 5, 3 + (i % 3))).join(""), color: "#FF665A" },
      { path: Array.from({ length: 7 }, (_, i) => star(((i * 61) % 86) + 7, ((i * 29) % 86) + 7, 6, 2.5, 4)).join(""), color: "#FFD447" },
      { path: Array.from({ length: 6 }, (_, i) => { const x = ((i * 43) % 80) + 10; const y = ((i * 71) % 80) + 10; return `M${x} ${y}h8v3h-8Z`; }).join(""), color: "#3328A5" },
    ],
  },
  lamp: {
    name: "Lantern",
    box: 100,
    layers: [
      { path: "M47 2H53V14H47Z" },
      { path: "M30 18H70L64 26H36ZM36 78H64L70 86H30Z" },
      { path: "M36 26H64C72 40 72 64 64 78H36C28 64 28 40 36 26Z", opacity: 0.85 },
      { path: "M50 36C57 46 57 58 50 66C43 58 43 46 50 36Z", color: "#FFE14D" },
    ],
  },
} satisfies Record<string, Motif>;

export type MotifKey = keyof typeof MOTIFS_RAW;
export const MOTIFS: Record<MotifKey, Motif> = MOTIFS_RAW;
export const MOTIF_KEYS = Object.keys(MOTIFS) as MotifKey[];
