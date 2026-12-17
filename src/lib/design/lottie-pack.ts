/**
 * Kalavix animated sticker pack: original Lottie animations generated in code
 * (no third-party files, so Kalavix owns them). Each builder returns a fresh
 * Lottie JSON object (200×200, 30 fps) and most take the user's colour.
 */

type Vec = number[];
type Ease = { i: { x: number; y: number }; o: { x: number; y: number } };
const SMOOTH: Ease = { i: { x: 0.4, y: 1 }, o: { x: 0.6, y: 0 } };
const LINEAR: Ease = { i: { x: 1, y: 1 }, o: { x: 0, y: 0 } };

const FR = 30;
const SIZE = 200;
const GOLD = "#FFC83D";
const PINK = "#FF4F8B";
const ORANGE = "#FF8A1F";
const TEAL = "#21C7B5";
const YELLOW = "#FFE14D";
const WHITE = "#FFFFFF";

const arr = (v: number | Vec) => (Array.isArray(v) ? v : [v]);
const st = (v: number | Vec | object) => ({ a: 0, k: v });

/** Animated property from [frame, value] pairs. */
function an(keys: [number, number | Vec][], ease: Ease = SMOOTH) {
  return {
    a: 1,
    k: keys.map(([t, v], i) => (i < keys.length - 1 ? { t, s: arr(v), i: ease.i, o: ease.o } : { t, s: arr(v) })),
  };
}

/**
 * Looping keyframes: `points` describe one life cycle in local frames
 * (0 ≤ t < period); the cycle is shifted by `offset` and wrapped, so frame 0
 * and frame `period` show the same thing and the loop is seamless.
 */
function cyc(points: [number, number | Vec][], offset: number, period: number) {
  const mapped = points.map(([t, v]) => [(((t + offset) % period) + period) % period, arr(v)] as [number, Vec]).sort((a, b) => a[0] - b[0]);
  const last = mapped[mapped.length - 1];
  const first = mapped[0];
  const span = first[0] + period - last[0];
  const f = span > 0 ? (period - last[0]) / span : 0;
  const edge = last[1].map((lv, i) => lv + (first[1][i] - lv) * f);
  const keys: [number, Vec][] = [];
  if (first[0] > 0) keys.push([0, edge]);
  keys.push(...mapped);
  if (last[0] < period) keys.push([period, edge]);
  return an(keys, LINEAR);
}

function rgb(hex: string): Vec {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0.47, 0.33, 0.91, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
}

/* ---------- shapes ---------- */

const ell = (w: number, h: number, x = 0, y = 0) => ({ ty: "el", d: 1, p: st([x, y]), s: st([w, h]) });
const rect = (w: number, h: number, r = 0, x = 0, y = 0) => ({ ty: "rc", d: 1, p: st([x, y]), s: st([w, h]), r: st(r) });
const starShape = (pt: number, or: number, ir: number, rot = 0) => ({ ty: "sr", sy: 1, d: 1, pt: st(pt), p: st([0, 0]), r: st(rot), ir: st(ir), is: st(0), or: st(or), os: st(0) });
const fill = (hex: string, o: number | object = 100) => ({ ty: "fl", c: st(rgb(hex)), o: typeof o === "number" ? st(o) : o, r: 1 });
const stroke = (hex: string, w: number, o: number | object = 100) => ({ ty: "st", c: st(rgb(hex)), o: typeof o === "number" ? st(o) : o, w: st(w), lc: 2, lj: 2, ml: 4 });
const trim = (s: object, e: object) => ({ ty: "tm", s, e, o: st(0), m: 1 });

/** Straight-edged path through points. */
function poly(points: Vec[], closed = true) {
  const z = points.map(() => [0, 0]);
  return { ty: "sh", d: 1, ks: st({ i: z, o: z.map((p) => [...p]), v: points, c: closed }) };
}

/** Path from an SVG-like start point and cubic segments [c1, c2, end]; the last end closes the shape. */
function cubic(start: Vec, segs: [Vec, Vec, Vec][], closed = true, dx = 0, dy = 0, k = 1) {
  const P = (p: Vec) => [(p[0] + dx) * k, (p[1] + dy) * k];
  const v: Vec[] = [P(start)];
  const i: Vec[] = [[0, 0]];
  const o: Vec[] = [];
  segs.forEach(([c1, c2, end], n) => {
    const from = v[v.length - 1];
    o.push([P(c1)[0] - from[0], P(c1)[1] - from[1]]);
    const isClose = closed && n === segs.length - 1;
    const to = isClose ? v[0] : P(end);
    const inT = [P(c2)[0] - to[0], P(c2)[1] - to[1]];
    if (isClose) i[0] = inT;
    else {
      v.push(to);
      i.push(inT);
    }
  });
  if (o.length < v.length) o.push([0, 0]);
  return { ty: "sh", d: 1, ks: st({ i, o, v, c: closed }) };
}

type Tr = { p?: object; a?: object; s?: object; r?: object; o?: object };
const tr = (t: Tr = {}) => ({ ty: "tr", p: st([0, 0]), a: st([0, 0]), s: st([100, 100]), r: st(0), o: st(100), sk: st(0), sa: st(0), ...t });
const group = (items: object[], t: Tr = {}) => ({ ty: "gr", it: [...items, tr(t)] });

type Ks = { p?: object; a?: object; s?: object; r?: object; o?: object };
let layerIndex = 0;
function layer(shapes: object[], ks: Ks = {}, op = 60) {
  layerIndex += 1;
  return {
    ddd: 0, ind: layerIndex, ty: 4, nm: `L${layerIndex}`, sr: 1, ao: 0, ip: 0, op, st: 0, bm: 0,
    ks: { o: st(100), r: st(0), p: st([0, 0, 0]), a: st([0, 0, 0]), s: st([100, 100, 100]), ...ks },
    shapes,
  };
}

/** Layers are given bottom → top; Lottie draws the first layer on top, so reverse. */
function comp(name: string, op: number, layers: object[]) {
  return { v: "5.7.4", fr: FR, ip: 0, op, w: SIZE, h: SIZE, nm: name, ddd: 0, assets: [], markers: [], layers: [...layers].reverse() };
}

/** Small deterministic random generator so every build looks the same. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const HEART = (k: number) =>
  cubic([50, 88], [[[20, 66], [6, 50], [6, 32]], [[6, 18], [17, 8], [30, 8]], [[39, 8], [46, 13], [50, 20]], [[54, 13], [61, 8], [70, 8]], [[83, 8], [94, 18], [94, 32]], [[94, 50], [80, 66], [50, 88]]], true, -50, -48, k);

/* ---------- the pack ---------- */

function fireworks(c: string) {
  const op = 60;
  const burst = (x: number, y: number, color: string, t0: number, size: number) => {
    const rays = Array.from({ length: 12 }, (_, n) =>
      group([rect(3.5, 12, 2, 0, 0), fill(n % 2 ? WHITE : color)], { r: st(n * 30), p: an([[t0, [0, -6]], [t0 + 18, [0, -size]]]) }),
    );
    const dots = Array.from({ length: 12 }, (_, n) => group([ell(5, 5), fill(color)], { r: st(n * 30 + 15), p: an([[t0, [0, -4]], [t0 + 20, [0, -size * 0.7]]]) }));
    return layer([...rays, ...dots], { p: st([x, y, 0]), o: an([[0, 0], [t0, 0], [t0 + 1, 100], [t0 + 14, 100], [Math.min(op, t0 + 28), 0]], LINEAR), s: an([[t0, [60, 60, 100]], [t0 + 22, [100, 100, 100]]]) }, op);
  };
  return comp("Fireworks", op, [burst(100, 95, c, 0, 70), burst(58, 62, GOLD, 16, 48), burst(146, 70, PINK, 30, 52)]);
}

function fallers(name: string, palette: string[], kind: "confetti" | "petals" | "snow", seed: number) {
  const op = 90;
  const r = rng(seed);
  const count = kind === "snow" ? 22 : 24;
  const layers = Array.from({ length: count }, (_, n) => {
    const x = 8 + r() * 184;
    const drift = (r() - 0.5) * 40;
    const off = Math.round(r() * op);
    const spin = (r() > 0.5 ? 1 : -1) * 360 * (1 + Math.round(r()));
    const color = palette[n % palette.length];
    const shape =
      kind === "confetti" ? (n % 3 === 0 ? ell(7, 7) : rect(9, 5, 1)) : kind === "petals" ? ell(9, 15) : ell(6 + r() * 5, 6 + r() * 5);
    const pts: [number, Vec][] = [0, 1, 2, 3, 4, 5, 6].map((q) => {
      const t = (q / 6) * (op - 0.5);
      return [t, [x + Math.sin((q / 6) * Math.PI * 2) * 10 + drift * (q / 6), -12 + (q / 6) * 224, 0]];
    });
    return layer([group([shape, fill(color, kind === "snow" ? 85 : 100)])], {
      p: cyc(pts, off, op),
      r: kind === "snow" ? st(0) : cyc([[0, 0], [op - 0.5, spin]], off, op),
      s: kind === "confetti" ? cyc([[0, [100, 100, 100]], [op / 4, [15, 100, 100]], [op / 2, [100, 100, 100]], [(3 * op) / 4, [15, 100, 100]], [op - 0.5, [100, 100, 100]]], off, op) : st([100, 100, 100]),
    }, op);
  });
  return comp(name, op, layers);
}

function sparkles(c: string) {
  const op = 60;
  const one = (x: number, y: number, size: number, color: string, t0: number) =>
    layer([group([starShape(4, size, size * 0.22), fill(color)])], { p: st([x, y, 0]), s: an([[t0, [0, 0, 100]], [t0 + 15, [100, 100, 100]], [t0 + 30, [0, 0, 100]]]), r: an([[t0, 0], [t0 + 30, 90]], LINEAR) }, op);
  return comp("Sparkles", op, [one(70, 110, 46, c, 0), one(135, 70, 30, GOLD, 20), one(140, 140, 22, c, 30), one(55, 55, 18, GOLD, 10)]);
}

function diya() {
  const op = 40;
  const bowl = layer([group([cubic([55, 125], [[[85, 125], [115, 125], [145, 125]], [[140, 160], [60, 160], [55, 125]]]), fill("#D9822B")]), group([ell(92, 14, 100, 125), fill("#F4B942")]), group([ell(46, 6, 100, 125), fill("#8A4A12", 60)])]);
  const glow = layer([group([ell(84, 84), fill("#FFD36B")])], { p: st([100, 92, 0]), o: an([[0, 18], [10, 32], [20, 20], [30, 34], [40, 18]]) }, op);
  const flamePath = () => cubic([0, -44], [[[0, -44], [12, -24], [12, -10]], [[12, -4], [7, 0], [0, 0]], [[-7, 0], [-12, -4], [-12, -10]], [[-12, -24], [0, -44], [0, -44]]]);
  const flame = layer(
    [group([flamePath(), fill(ORANGE)]), group([flamePath(), fill(YELLOW)], { s: st([55, 60]), p: st([0, -1]) })],
    {
      p: st([100, 122, 0]),
      s: an([[0, [100, 100, 100]], [8, [92, 112, 100]], [16, [104, 95, 100]], [26, [95, 110, 100]], [34, [102, 98, 100]], [40, [100, 100, 100]]]),
      r: an([[0, 0], [10, -4], [20, 3], [30, -2], [40, 0]]),
    },
    op,
  );
  return comp("Diya", op, [glow, bowl, flame].map((l) => ({ ...l, op })));
}

function heartbeat(c: string) {
  const op = 40;
  const heart = layer([group([HEART(1.5), fill(c)]), group([ell(16, 10, -28, -30), fill(WHITE, 55)], { r: st(-35) })], {
    p: st([100, 102, 0]),
    s: an([[0, [100, 100, 100]], [6, [118, 118, 100]], [12, [100, 100, 100]], [18, [112, 112, 100]], [26, [100, 100, 100]], [40, [100, 100, 100]]]),
  }, op);
  return comp("Heartbeat", op, [heart]);
}

function floatingHearts(c: string) {
  const op = 90;
  const cols = [c, PINK, "#FF6B6B", c, PINK];
  const layers = cols.map((color, n) => {
    const x = 40 + n * 30;
    const life = 60;
    const pts: [number, Vec][] = [0, 1, 2, 3, 4].map((q) => [(q / 4) * life, [x + Math.sin(q * 1.6 + n) * 12, 200 - (q / 4) * 190, 0]]);
    pts.push([op - 0.5, [x, 200, 0]]);
    return layer([group([HEART(0.32 + (n % 2) * 0.1), fill(color)])], {
      p: cyc(pts, n * 18, op),
      o: cyc([[0, 0], [8, 100], [life - 12, 100], [life, 0], [op - 0.5, 0]], n * 18, op),
    }, op);
  });
  return comp("Floating hearts", op, layers);
}

function pulseRings(c: string) {
  const op = 60;
  const ring = (off: number) =>
    layer([group([ell(150, 150), stroke(c, 5)])], { p: st([100, 100, 0]), s: cyc([[0, [15, 15, 100]], [op - 0.5, [100, 100, 100]]], off, op), o: cyc([[0, 100], [op - 0.5, 0]], off, op) }, op);
  const dot = layer([group([ell(34, 34), fill(c)])], { p: st([100, 100, 0]), s: an([[0, [100, 100, 100]], [10, [112, 112, 100]], [20, [100, 100, 100]], [60, [100, 100, 100]]]) }, op);
  return comp("Pulse", op, [ring(0), ring(20), ring(40), dot]);
}

function bounceArrow(c: string) {
  const op = 30;
  const arrow = layer([group([rect(22, 60, 6, 0, -30), fill(c)]), group([poly([[-34, 0], [34, 0], [0, 38]]), fill(c)])], { p: an([[0, [100, 92, 0]], [15, [100, 112, 0]], [30, [100, 92, 0]]]) }, op);
  return comp("Bouncing arrow", op, [arrow]);
}

function typingDots(c: string) {
  const op = 36;
  const dot = (n: number) => layer([group([ell(26, 26), fill(c)])], { p: cyc([[0, [60 + n * 40, 104, 0]], [6, [60 + n * 40, 84, 0]], [12, [60 + n * 40, 104, 0]], [op - 0.5, [60 + n * 40, 104, 0]]], n * 6, op), o: cyc([[0, 55], [6, 100], [12, 55], [op - 0.5, 55]], n * 6, op) }, op);
  return comp("Typing dots", op, [dot(0), dot(1), dot(2)]);
}

function balloons(c: string) {
  const op = 120;
  const one = (x: number, color: string, off: number) => {
    const pts: [number, Vec][] = [0, 1, 2, 3, 4, 5, 6].map((q) => [(q / 6) * (op - 0.5), [x + Math.sin(q * 1.2) * 10, 250 - (q / 6) * 320, 0]]);
    return layer([
      group([cubic([0, 24], [[[6, 34], [-6, 44], [2, 58]]], false), stroke("#7A7A7A", 1.6)]),
      group([poly([[-5, 26], [5, 26], [0, 19]]), fill(color)]),
      group([ell(38, 46), fill(color)]),
      group([ell(8, 12, -9, -10), fill(WHITE, 50)], { r: st(25) }),
    ], { p: cyc(pts, off, op) }, op);
  };
  return comp("Balloons", op, [one(60, c, 0), one(105, PINK, 40), one(150, GOLD, 80)]);
}

function glowRays(c: string) {
  const op = 120;
  const rays = Array.from({ length: 16 }, (_, n) => group([poly([[-7, -20], [7, -20], [0, -96]]), fill(n % 2 ? GOLD : c, 70)], { r: st(n * 22.5) }));
  const spin = layer(rays, { p: st([100, 100, 0]), r: an([[0, 0], [op, 22.5]], LINEAR), o: an([[0, 70], [60, 100], [120, 70]]) }, op);
  const core = layer([group([ell(46, 46), fill(GOLD)]), group([ell(28, 28), fill(WHITE, 80)])], { p: st([100, 100, 0]), s: an([[0, [100, 100, 100]], [60, [112, 112, 100]], [120, [100, 100, 100]]]) }, op);
  return comp("Glow rays", op, [spin, core]);
}

function twinkle(c: string) {
  const op = 60;
  const r = rng(7);
  const layers = Array.from({ length: 10 }, (_, n) => {
    const s = 8 + r() * 14;
    return layer([group([starShape(4, s, s * 0.25), fill(n % 3 ? GOLD : c)])], { p: st([15 + r() * 170, 15 + r() * 170, 0]), s: cyc([[0, [10, 10, 100]], [10, [100, 100, 100]], [22, [10, 10, 100]], [op - 0.5, [10, 10, 100]]], Math.round(r() * op), op) }, op);
  });
  return comp("Twinkle", op, layers);
}

function checkDraw(c: string) {
  const op = 60;
  const circle = layer([group([ell(130, 130), stroke(c, 10), trim(st(0), an([[0, 0], [18, 100]]))])], { p: st([100, 100, 0]), o: an([[0, 100], [48, 100], [58, 0]]) }, op);
  const tick = layer([group([poly([[-30, 2], [-8, 24], [34, -22]], false), stroke(c, 12), trim(st(0), an([[0, 0], [14, 0], [28, 100]]))])], { p: st([100, 100, 0]), o: an([[0, 100], [48, 100], [58, 0]]), s: an([[0, [100, 100, 100]], [28, [100, 100, 100]], [33, [112, 112, 100]], [38, [100, 100, 100]]]) }, op);
  return comp("Tick", op, [circle, tick]);
}

function underline(c: string) {
  const op = 60;
  const sw = layer([group([cubic([-80, 10], [[[-30, -8], [30, -10], [80, -2]]], false), stroke(c, 10), trim(an([[0, 0], [38, 0], [54, 100]]), an([[0, 0], [16, 100]]))])], { p: st([100, 110, 0]) }, op);
  return comp("Underline", op, [sw]);
}

function spinBurst(c: string) {
  const op = 90;
  const b = layer([group([starShape(18, 92, 76), fill(c)]), group([ell(132, 132), stroke(WHITE, 3, 60)])], { p: st([100, 100, 0]), r: an([[0, 0], [op, 20]], LINEAR), s: an([[0, [100, 100, 100]], [45, [106, 106, 100]], [90, [100, 100, 100]]]) }, op);
  return comp("Spinning burst", op, [b]);
}

function giftShake(c: string) {
  const op = 60;
  const box = layer([
    group([rect(96, 76, 4, 0, 30), fill(c)]),
    group([rect(16, 76, 0, 0, 30), fill(GOLD)]),
  ], { p: st([100, 110, 0]), r: an([[0, 0], [4, -7], [8, 7], [12, -5], [16, 5], [20, 0], [60, 0]]), a: st([0, 60, 0]) }, op);
  const lid = layer([
    group([rect(108, 22, 4, 0, -14), fill(c)]),
    group([rect(16, 22, 0, 0, -14), fill(GOLD)]),
    group([ell(30, 20, -14, -32), fill(GOLD)], { r: st(-25) }),
    group([ell(30, 20, 14, -32), fill(GOLD)], { r: st(25) }),
  ], { p: an([[0, [100, 112, 0]], [4, [100, 100, 0]], [10, [100, 104, 0]], [16, [100, 100, 0]], [22, [100, 112, 0]], [60, [100, 112, 0]]]), r: an([[0, 0], [4, -7], [8, 7], [12, -5], [16, 5], [20, 0], [60, 0]]) }, op);
  return comp("Gift", op, [box, lid]);
}

function bell() {
  const op = 60;
  const body = cubic([-38, 30], [[[-38, 30], [-30, 20], [-30, -4]], [[-30, -30], [-16, -44], [0, -44]], [[16, -44], [30, -30], [30, -4]], [[30, 20], [38, 30], [38, 30]], [[38, 30], [-38, 30], [-38, 30]]]);
  const swing = an([[0, 0], [5, 16], [12, -14], [19, 10], [26, -6], [32, 3], [36, 0], [60, 0]]);
  const b = layer([group([ell(16, 16, 0, 36), fill("#B8860B")]), group([body, fill(GOLD)]), group([rect(80, 8, 4, 0, 30), fill("#E0A82E")]), group([ell(12, 12, 0, -48), fill("#E0A82E")])], { p: st([100, 92, 0]), r: swing, a: st([0, -48, 0]) }, op);
  return comp("Bell", op, [b]);
}

function kite(c: string) {
  const op = 60;
  const sway: [number, Vec][] = [0, 1, 2, 3].map((q) => [(q / 4) * op, [100 + Math.sin((q / 4) * Math.PI * 2) * 12, 86 + Math.cos((q / 4) * Math.PI * 2) * 6, 0]]);
  const k = layer([
    group([cubic([0, 52], [[[-8, 70], [10, 80], [-4, 100]]], false), stroke("#555555", 1.6)]),
    group([poly([[-6, 60], [6, 60], [0, 68]]), fill(PINK)]),
    group([poly([[-6, 78], [6, 78], [0, 86]]), fill(GOLD)]),
    group([poly([[0, -50], [38, 0], [0, 52], [-38, 0]]), fill(c)]),
    group([poly([[0, -50], [38, 0], [0, 0]]), fill(WHITE, 30)]),
    group([poly([[0, -50], [0, 52]], false), stroke(WHITE, 2, 70)]),
    group([poly([[-38, 0], [38, 0]], false), stroke(WHITE, 2, 70)]),
  ], { p: cyc(sway, 0, op), r: an([[0, -8], [30, 8], [60, -8]]) }, op);
  return comp("Kite", op, [k]);
}

function rangoli(c: string) {
  const op = 120;
  const outer = layer(Array.from({ length: 8 }, (_, n) => group([ell(22, 52, 0, -46), fill(n % 2 ? c : ORANGE)], { r: st(n * 45) })), { p: st([100, 100, 0]), r: an([[0, 0], [op, 45]], LINEAR) }, op);
  const inner = layer(Array.from({ length: 8 }, (_, n) => group([ell(14, 30, 0, -24), fill(n % 2 ? GOLD : PINK)], { r: st(n * 45 + 22.5) })), { p: st([100, 100, 0]), r: an([[0, 0], [op, -45]], LINEAR) }, op);
  const core = layer([group([ell(30, 30), fill(GOLD)]), group([ell(14, 14), fill(c)])], { p: st([100, 100, 0]), s: an([[0, [100, 100, 100]], [60, [115, 115, 100]], [120, [100, 100, 100]]]) }, op);
  return comp("Rangoli", op, [outer, inner, core]);
}

function loadingRing(c: string) {
  const op = 45;
  const ring = layer([group([ell(120, 120), stroke(c, 12), trim(an([[0, 0], [22, 0], [45, 100]]), an([[0, 0], [22, 100], [45, 100]]))])], { p: st([100, 100, 0]), r: an([[0, 0], [op, 360]], LINEAR) }, op);
  return comp("Spinner", op, [ring]);
}

export type LottiePackItem = { key: string; name: string; recolour: boolean; build: (color: string) => object };

export const LOTTIE_PACK: LottiePackItem[] = [
  { key: "fireworks", name: "Fireworks", recolour: true, build: fireworks },
  { key: "diya", name: "Diya flame", recolour: false, build: () => diya() },
  { key: "confetti", name: "Confetti", recolour: true, build: (c) => fallers("Confetti", [c, GOLD, PINK, TEAL, ORANGE], "confetti", 3) },
  { key: "petals", name: "Marigold petals", recolour: false, build: () => fallers("Petals", [ORANGE, YELLOW, "#FF6A00", "#E63946"], "petals", 11) },
  { key: "sparkles", name: "Sparkles", recolour: true, build: sparkles },
  { key: "twinkle", name: "Twinkle stars", recolour: true, build: twinkle },
  { key: "rays", name: "Glow rays", recolour: true, build: glowRays },
  { key: "rangoli", name: "Rangoli spin", recolour: true, build: rangoli },
  { key: "burst", name: "Spinning burst", recolour: true, build: spinBurst },
  { key: "heartbeat", name: "Heartbeat", recolour: true, build: heartbeat },
  { key: "hearts", name: "Floating hearts", recolour: true, build: floatingHearts },
  { key: "balloons", name: "Balloons", recolour: true, build: balloons },
  { key: "gift", name: "Gift shake", recolour: true, build: giftShake },
  { key: "bell", name: "Ringing bell", recolour: false, build: () => bell() },
  { key: "kite", name: "Kite", recolour: true, build: kite },
  { key: "snow", name: "Snowfall", recolour: true, build: (c) => fallers("Snow", [WHITE, "#DDE8FF", c], "snow", 5) },
  { key: "pulse", name: "Pulse rings", recolour: true, build: pulseRings },
  { key: "arrow", name: "Bouncing arrow", recolour: true, build: bounceArrow },
  { key: "tick", name: "Tick", recolour: true, build: checkDraw },
  { key: "underline", name: "Underline", recolour: true, build: underline },
  { key: "dots", name: "Typing dots", recolour: true, build: typingDots },
  { key: "spinner", name: "Spinner", recolour: true, build: loadingRing },
];

export const LOTTIE_PACK_KEYS = LOTTIE_PACK.map((p) => p.key);

export function buildPackLottie(key: string, color = "#7955E9"): object | null {
  const item = LOTTIE_PACK.find((p) => p.key === key);
  if (!item) return null;
  layerIndex = 0;
  return item.build(color);
}
