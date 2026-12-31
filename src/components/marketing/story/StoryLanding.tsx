"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";
import { HeroSearch } from "@/components/marketing/HeroSearch";
import { SHOWCASE, showcaseSrc } from "./showcase";
import { DiyaArt, KiteArt, PIXEL_ICONS, PixelIcon, SparkleArt } from "./pixels";
import "./story.css";

/**
 * Signed-out landing: a scroll story.
 * 1. Hero: a kite flies in, 7 pixel icons appear and turn into the headline; search + start button below,
 *    a fan of real templates along the bottom.
 * 2. Pinned stage: the cards scatter, pile up and roll by in a wheel under "From idea to post".
 * 3. Dark manifesto: one long line scrolls sideways while words drop in and stickers pop.
 * All motion is computed from scroll position + time in one requestAnimationFrame loop (no libraries).
 * The previous design is kept in ClassicHero.tsx (LANDING_DESIGN=classic or /?design=classic).
 */

type Labels = { search: string; popular: string; sub: string; start: string; explore: string };

const STORY_SCREENS = 3.7; // scroll length of the pinned story, in screen heights (section = 470vh)

const COPY = {
  en: {
    headline: "Design in Minutes",
    note: (n: number) => `${n.toLocaleString("en-IN")}+ templates · Hindi & English · Free to start`,
    proc1: [["From", true], ["idea", false], ["CHIP", false], ["to", true], ["post,", false]] as [string, boolean][],
    proc2: [["made", false], ["in", true], ["two", false], ["minutes", false]] as [string, boolean][],
    procSub: "Pick a template, add your logo and number, download for WhatsApp and Instagram.",
    introA: [["Every", true], ["festival,", false]] as [string, boolean][],
    introB: [["every", false], ["offer.", true]] as [string, boolean][],
    tags: ["Festival ready", "हिंदी + English", "2-minute posts"],
    cta: "Start free",
  },
  hi: {
    headline: "मिनटों में डिज़ाइन",
    note: (n: number) => `${n.toLocaleString("en-IN")}+ टेम्पलेट · हिंदी और English · मुफ़्त शुरू करें`,
    proc1: [["आइडिया", true], ["से", false], ["CHIP", false], ["पोस्ट", true], ["तक,", false]] as [string, boolean][],
    proc2: [["बस", false], ["दो", true], ["मिनट", false], ["में", false]] as [string, boolean][],
    procSub: "टेम्पलेट चुनें, लोगो और नंबर जोड़ें, WhatsApp और Instagram के लिए डाउनलोड करें।",
    introA: [["हर", true], ["त्योहार,", false]] as [string, boolean][],
    introB: [["हर", false], ["ऑफ़र।", true]] as [string, boolean][],
    tags: ["दिवाली के लिए तैयार", "हिंदी + English", "2 मिनट में पोस्ट"],
    cta: "मुफ़्त शुरू करें",
  },
};

/** The manifesto line after the intro block. w = word (grey = true), t = tag, s = template sticker, d = diya, k = sparkle. */
type MItem = { w: string; grey?: boolean } | { t: string; bg: string; r: number; small?: boolean; dot?: boolean } | { s: number; r: number; size: number } | { d: true; r: number } | { k: true } | { stack: { t: string; bg: string; r: number; small?: boolean; dot?: boolean }[] };
const MANIFESTO: Record<"en" | "hi", MItem[]> = {
  en: [
    { s: 1, r: -12, size: 1.15 }, { w: "Wishes,", grey: true },
    { stack: [{ t: "50% off", bg: "#FFB59F", r: -8, dot: true }, { t: "new arrivals", bg: "#CFC2FF", r: 6, small: true }] },
    { w: "offers" }, { w: "and", grey: true }, { w: "invitations" }, { k: true }, { d: true, r: -6 },
    { w: "in" }, { w: "Hindi" }, { w: "and", grey: true }, { w: "English" }, { w: "–", grey: true },
    { t: "WhatsApp", bg: "#B9EBD5", r: -8 }, { s: 2, r: 10, size: 1 }, { k: true }, { t: "Instagram", bg: "#FFC6DA", r: 3 },
    { w: "for", grey: true }, { w: "every", grey: true }, { t: "kirana", bg: "#FFD447", r: -10 }, { s: 3, r: -8, size: 1 },
    { w: "shop," }, { w: "salon," }, { w: "school", grey: true }, { w: "and" }, { w: "studio" }, { w: "in", grey: true }, { w: "Bharat." },
  ],
  hi: [
    { s: 1, r: -12, size: 1.15 }, { w: "शुभकामनाएँ,", grey: true },
    { stack: [{ t: "50% छूट", bg: "#FFB59F", r: -8, dot: true }, { t: "नया स्टॉक", bg: "#CFC2FF", r: 6, small: true }] },
    { w: "ऑफ़र" }, { w: "और", grey: true }, { w: "निमंत्रण" }, { k: true }, { d: true, r: -6 },
    { w: "हिंदी" }, { w: "और", grey: true }, { w: "English" }, { w: "में", grey: true }, { w: "–", grey: true },
    { t: "WhatsApp", bg: "#B9EBD5", r: -8 }, { s: 2, r: 10, size: 1 }, { k: true }, { t: "Instagram", bg: "#FFC6DA", r: 3 },
    { w: "भारत", grey: true }, { w: "की", grey: true }, { t: "किराना", bg: "#FFD447", r: -10 }, { s: 3, r: -8, size: 1 },
    { w: "दुकान," }, { w: "सैलून," }, { w: "स्कूल", grey: true }, { w: "और" }, { w: "स्टूडियो" }, { w: "के", grey: true }, { w: "लिए।" },
  ],
};

// ---------- easing ----------
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const eOut = (t: number) => 1 - Math.pow(1 - t, 3);
const eInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const backOut = (t: number, c1 = 1.15) => 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      if (bx(t) < x) lo = t; else hi = t;
    }
    return by(t);
  };
}
const glide = bezier(0.25, 0.75, 0.2, 1);
const chase = (w: number, dt: number) => 1 - Math.pow(1 - w, dt / 16.67);

type Pose = [x: number, y: number, rot: number, scale: number, op: number];
const mix = (a: Pose, b: Pose, t: number): Pose => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t)];

/** Catmull-Rom through timed points [t, x, y]. */
function flight(pts: [number, number, number][], t: number): [number, number] {
  if (t <= pts[0][0]) return [pts[0][1], pts[0][2]];
  const last = pts[pts.length - 1];
  if (t >= last[0]) return [last[1], last[2]];
  let i = 0;
  while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0]);
  const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return [cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
}

type Dims = { W: number; H: number; fanY: number; mobile: boolean; n: number; hfs: number; ic: number; pfs: number; mfs: number; cw: number };
function measureDims(): Dims {
  const W = window.innerWidth, H = window.innerHeight;
  // phones and portrait tablets use the stacked layout; landscape tablets and laptops the wide one
  const mobile = W < 640 || W < H * 0.9;
  const hfs = mobile ? Math.min(W * 0.12, H * 0.075) : Math.min(W * 0.074, H * 0.12);
  return {
    W, H, mobile, fanY: H * 0.86,
    n: mobile ? Math.min(1, W / 560) : clamp(W / 1440, 0.62, 1.25),
    hfs, ic: hfs * 0.62,
    pfs: mobile ? Math.min(W * 0.085, 40) : Math.min(W * 0.0335, H * 0.062),
    mfs: mobile ? Math.min(W * 0.11, H * 0.075) : Math.min(W * 0.05, H * 0.1),
    cw: mobile ? Math.min(W * 0.4, H * 0.24) : Math.min(W / 1440, H / 780) * 218,
  };
}

/** set a style only when the value changed; unchanged writes still cost the browser work */
const cache = new WeakMap<HTMLElement, Record<string, string>>();
function css(el: HTMLElement, prop: "opacity" | "transform" | "visibility" | "clipPath" | "filter", v: string) {
  let c = cache.get(el);
  if (!c) cache.set(el, (c = {}));
  if (c[prop] === v) return;
  c[prop] = v;
  el.style[prop] = v;
}
const r1 = (n: number) => Math.round(n * 10) / 10; // px: 0.1 is plenty, and fewer distinct values = fewer writes
const r3 = (n: number) => Math.round(n * 1000) / 1000;

// ---------- card poses ----------
const step = (R: number, cw: number) => 2 * Math.asin(Math.min(1, (1.05 * cw) / (2 * R)));
const DEG = 180 / Math.PI;
function fanPose(i: number, d: Dims): Pose {
  const { W, H, cw, mobile } = d;
  if (i > 5) return [W * 0.5, H * 1.4, 0, 1, 0];
  const R = mobile ? W * 1.35 : (1250 * W) / 1440;
  const th = (i - 2.5) * step(R, cw);
  const cx = mobile ? W * 0.5 : W * 0.55, cy = d.fanY + R;
  return [cx + R * Math.sin(th) - (mobile ? 0 : W * 0.02), cy - R * Math.cos(th), th * DEG, 1, 1];
}
const SCATTER_D: [number, number, number][] = [[0.08, 0.46, -20], [0.2, 0.86, -12], [0.8, 0.84, 14], [0.38, 1.04, -8], [0.92, 0.42, 16], [0.62, 1.04, 9]];
const SCATTER_M: [number, number, number][] = [[0.06, 0.6, -20], [0.45, 0.66, 12], [0.94, 0.6, 16], [0.22, 0.93, -14], [0.72, 0.96, 9], [0.5, 1.3, 0]];
function scatterPose(i: number, d: Dims): Pose {
  if (i > 5) return fanPose(i, d);
  const [fx, fy, r] = (d.mobile ? SCATTER_M : SCATTER_D)[i];
  return [d.W * fx, d.H * (d.H < 500 && fy < 0.1 ? fy + 0.08 : fy), r, 1, 1];
}
function pilePose(i: number, d: Dims): Pose {
  const sign = i % 2 ? -1 : 1;
  return [d.W * 0.5 + ((i % 3) - 1) * d.cw * 0.08, d.H * 0.62 + (((i * 7) % 5) - 2) * d.cw * 0.04, sign * (4 + i * 1.3), 1, 1];
}
function wheelPose(i: number, rot: number, d: Dims): Pose {
  const { W, H, cw, mobile } = d;
  const R = mobile ? W * 1.2 : (900 * W) / 1440;
  const slot = ((((i + rot) % 12) + 12) % 12) - 5.5;
  const a = slot * step(R, cw);
  const cx = W * 0.5, cy = (mobile ? H * 0.76 : H * 0.82) + R;
  const deg = a * DEG;
  return [cx + R * Math.sin(a), cy - R * Math.cos(a), deg, 1, clamp((62 - Math.abs(deg)) / 6)];
}

// ---------- component ----------
export function StoryLanding({ locale, total, startHref, labels, season }: { locale: "en" | "hi"; total: number; season: string | null; startHref: string; labels: Labels }) {
  const c = COPY[locale];
  const hi = locale === "hi";
  const deck = SHOWCASE; // 12 photo cards (showcase.ts); first 6 = the hero fan
  // Devanagari must not be split into letters (it breaks the joined shapes), so Hindi animates word by word
  const units = hi ? c.headline.split(/(\s+)/).filter(Boolean) : c.headline.split("");
  const [reduced, setReduced] = useState(false);

  const root = useRef<HTMLElement>(null);
  const heroInner = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const unitEls = useRef<(HTMLSpanElement | null)[]>([]);
  const iconEls = useRef<(HTMLSpanElement | null)[]>([]);
  const kite = useRef<HTMLDivElement>(null);
  const heroRest = useRef<HTMLDivElement>(null);
  const heroCol = useRef<HTMLDivElement>(null);
  const cardEls = useRef<(HTMLDivElement | null)[]>([]);
  const proc = useRef<HTMLDivElement>(null);
  const procWords = useRef<(HTMLSpanElement | null)[]>([]);
  const procSub = useRef<HTMLParagraphElement>(null);
  const procBtn = useRef<HTMLAnchorElement>(null);
  const man = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    const rootEl = root.current!, manEl = man.current!, trackEl = track.current!;
    let d = measureDims();
    let unitW: number[] = [], prefix: number[] = [0], headTop0 = 0;
    let items: { el: HTMLElement; left: number; done: boolean }[] = [];
    let trackW = 0, rootTop0 = 0, manTop0 = 0, manH = 0;
    const N = units.length;

    const consumed = (k: number) => (k <= 0 ? 0 : 7 - Math.ceil((7 * (N - k)) / N));
    const layout = (k: number, holderW: number) => {
      const gap = 0.2 * d.ic, gli = 1.6 * gap;
      const lw = prefix[clamp(k, 0, N)];
      const first = consumed(k), left = 7 - first;
      const iw = left > 0 ? left * d.ic + (left - 1) * gap : 0;
      const sep = lw > 0 && left > 0 ? gli : 0;
      const start = (holderW - (lw + sep + iw)) / 2;
      return { start, iconStart: start + lw + sep, first, gap };
    };
    const iconX = (L: ReturnType<typeof layout>, j: number) => L.iconStart + (j - L.first) * (d.ic + L.gap);

    const setVars = () => {
      const s = rootEl.style;
      s.setProperty("--n", String(d.n));
      s.setProperty("--pfs", `${d.pfs}px`);
      s.setProperty("--cw", `${d.cw}px`);
      s.setProperty("--ic", `${d.ic}px`);
      manEl.style.setProperty("--mfs", `${d.mfs}px`);
      // headline: shrink to fit the width if needed, then measure each letter/word
      const h = holder.current!;
      const fit = () => {
        h.style.fontSize = `${d.hfs}px`;
        unitW = unitEls.current.map((el) => el?.getBoundingClientRect().width ?? 0);
        return unitW.reduce((a, b) => a + b, 0);
      };
      const tw = fit();
      const max = d.W * (d.mobile ? 0.9 : 0.86);
      if (tw > max) {
        d.hfs *= max / tw;
        d.ic = d.hfs * 0.62;
        s.setProperty("--ic", `${d.ic}px`);
        fit();
      }
      h.style.height = `${d.hfs * (hi ? 1.45 : 1.12)}px`;
      // centre the hero (headline + search) and the card fan together, and let the cards fill spare height
      const col = heroCol.current!, rest = heroRest.current!;
      const contentH = rest.getBoundingClientRect().bottom - h.getBoundingClientRect().top;
      const NAV = 72, GAP = d.mobile ? 28 : 40;
      const fanH = (cw: number) => cw * 1.32 + cw * (d.mobile ? 0.3 : 0.18); // card height + the drop of the outer cards
      const room = d.H - NAV - contentH - GAP - 24;
      const maxCw = d.mobile ? Math.min(d.W * 0.46, d.H * 0.3) : Math.min(d.W / 1440, d.H / 780) * 280;
      d.cw = clamp(room / (d.mobile ? 1.62 : 1.5), d.cw * 0.8, Math.max(d.cw, maxCw));
      s.setProperty("--cw", `${d.cw}px`);
      const free = Math.max(0, d.H - NAV - contentH - GAP - fanH(d.cw));
      const top = NAV + clamp(free * 0.45, 16, d.H * 0.14);
      col.style.paddingTop = `${top}px`;
      d.fanY = top + contentH + GAP + d.cw * 0.66;
      prefix = [0];
      unitW.forEach((w, i) => prefix.push(prefix[i] + w));
      measurePositions();
    };
    // where things sit on the page (cheap; re-run when the page height changes)
    const measurePositions = () => {
      const sy = window.scrollY;
      headTop0 = holder.current!.getBoundingClientRect().top + sy;
      rootTop0 = rootEl.getBoundingClientRect().top + sy;
      const mr = manEl.getBoundingClientRect();
      manTop0 = mr.top + sy;
      manH = mr.height;
      lastY = -1; // force one full frame after re-measuring
      // manifesto items: where each sits along the track
      trackW = trackEl.scrollWidth;
      const prev = new Map(items.map((x) => [x.el, x.done]));
      const tl = trackEl.getBoundingClientRect().left;
      items = Array.from(trackEl.querySelectorAll<HTMLElement>("[data-m]")).map((el) => ({ el, left: el.getBoundingClientRect().left - tl, done: prev.get(el) ?? false }));
    };

    // The headline used to need over 4 seconds. It now plays faster, and only once per visit: coming back shows it at once.
    const SPEED = 1.8;
    let played = false;
    try {
      played = sessionStorage.getItem("kx-intro") === "1";
    } catch {}
    const ahead = played ? 60 : 0;
    const t0 = performance.now();
    let last = t0, raf = 0;
    const cardPose: Pose[] = deck.map(() => [0, 0, 0, 1, 0]);
    let procAt = -1, introDone = false, navDark = false, visible = true;
    let lastY = -1, settled = false, procSettled = false;

    // pause the work while neither section is on screen (each entry only reports the section that changed)
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => seen.set(e.target, e.isIntersecting));
        visible = [...seen.values()].some(Boolean);
      },
      { rootMargin: "100px" },
    );
    io.observe(rootEl);
    io.observe(manEl);

    const setNavDark = (v: boolean) => {
      if (v === navDark) return;
      navDark = v;
      document.documentElement.classList.toggle("kx-nav-dark", v);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(64, now - last);
      last = now;
      const t = reduced ? 99 : ahead + ((now - t0) / 1000) * SPEED;
      if (!visible && introDone) return;
      const { W, H, cw } = d;

      // read every position first (reading after writing forces the browser to re-layout mid-frame)
      const sy = window.scrollY;
      const rrTop = rootTop0 - sy;
      const mrTop = manTop0 - sy, mrBottom = mrTop + manH;
      // nothing moves once the intro is done, the scroll is still and the cards have caught up: skip the frame
      if (introDone && sy === lastY && settled && procSettled) return;
      lastY = sy;

      // ---- scroll progress (s = screens scrolled inside the story) ----
      const s = reduced ? 0 : clamp(-rrTop / H, 0, STORY_SCREENS);

      // ---- intro: kite → pixel icons → headline ----
      const h = holder.current!;
      const hw = h.clientWidth;
      const stepT = Math.min(0.22, 2.6 / N);
      const morph0 = 1.9, morphEnd = morph0 + N * stepT + 0.45;
      if (!introDone || t < morphEnd + 0.1) {
        const lineH = d.hfs * (hi ? 1.45 : 1.12);
        const iconY = (lineH - d.ic) / 2;
        const k = t < morph0 ? 0 : Math.min(N, Math.floor((t - morph0) / stepT) + 1);
        const f = t < morph0 ? 1 : k >= N && t > morph0 + N * stepT ? 1 : (t - morph0 - (k - 1) * stepT) / stepT;
        const g = glide(clamp(f / 0.9));
        const Lp = layout(k - 1, hw), Ln = layout(k, hw);
        unitEls.current.forEach((el, i) => {
          if (!el) return;
          if (i >= k) {
            css(el, "opacity", "0");
            return;
          }
          const x = lerp(Lp.start, Ln.start, g) + prefix[i];
          css(el, "opacity", "1");
          css(el, "transform", `translate3d(${r1(x)}px,0,0)`);
          const r = i === k - 1 ? range(f, 0.32, 0.9) : 1;
          css(el, "clipPath", r >= 1 ? "none" : `inset(-20% ${r1((1 - r) * 100)}% -20% -5%)`);
        });
        iconEls.current.forEach((el, j) => {
          if (!el) return;
          const pop = j === 0 ? (t >= 1.27 ? 1 : 0) : range(t, 1.27 + 0.03 + j * 0.07, 1.27 + 0.03 + j * 0.07 + 0.32);
          const fade = j === 0 ? (t >= 1.27 ? 1 : 0) : range(t, 1.27 + 0.03 + j * 0.07, 1.27 + 0.15 + j * 0.07);
          let x: number, sx = 1, sy = 1, rot = 0, op = fade, bright = 1;
          const sc = j === 0 ? 1 : pop > 0 ? backOut(pop, 1.6) : 0;
          if (j < Lp.first) {
            op = 0;
            x = 0;
          } else if (j < Ln.first) {
            // eaten this step: squash into an ink stroke, then spin away
            x = iconX(Lp, j);
            const a = range(f, 0, 0.45), b = range(f, 0.45, 1);
            sy = lerp(1, 0.16, eOut(a));
            sx = lerp(1, 1.25, eOut(a));
            rot = lerp(0, -28, a) + lerp(0, -62, b);
            bright = 1 - a;
            op = 1 - b;
          } else {
            x = lerp(iconX(Lp, j), iconX(Ln, j), g);
          }
          css(el, "opacity", String(r3(op)));
          css(el, "transform", `translate3d(${r1(x)}px,${r1(iconY)}px,0) rotate(${r1(rot)}deg) scale(${r3(sx * sc)},${r3(sy * sc)})`);
          css(el, "filter", bright < 1 ? `brightness(${r3(bright)})` : "none");
        });
        // the kite flies in and lands on the first icon slot
        const kEl = kite.current!;
        if (t < 1.33 && !reduced) {
          const hr = h.getBoundingClientRect(), pr = heroInner.current!.getBoundingClientRect();
          const L0 = layout(0, hw);
          const landX = ((hr.left - pr.left + iconX(L0, 0) + d.ic / 2) / pr.width) * 100;
          const landY = ((hr.top - pr.top + iconY + d.ic / 2) / pr.height) * 100;
          const P: [number, number, number][] = [
            [0.33, -4, 78], [0.45, 4, 70], [0.6, 14, 58], [0.7, 24, 44], [0.8, 33, 30], [0.87, 35, 34], [0.93, 29, 37], [1.0, 24, 33], [1.07, landX - 6, landY + 4], [1.15, landX - 2, landY + 1], [1.27, landX, landY],
          ];
          const [x, y] = flight(P, t);
          const [x2, y2] = flight(P, t + 0.02);
          const dir = Math.atan2(((y2 - y) * pr.height) / 100, ((x2 - x) * pr.width) / 100) * DEG;
          const land = range(t, 1.27, 1.33);
          const size = d.ic * 1.5;
          kEl.style.width = `${size}px`;
          kEl.style.opacity = t < 0.33 ? "0" : String(1 - land);
          kEl.style.transform = `translate3d(${(x / 100) * pr.width - size / 2}px,${(y / 100) * pr.height - size * 0.6}px,0) rotate(${dir * 0.35 + 8 * Math.sin(t * 9)}deg) scale(${lerp(1, 0.6, land)})`;
        } else kEl.style.opacity = "0";
        const rest = heroRest.current!;
        const ri = reduced ? 1 : eOut(range(t, 0.9, 1.6));
        rest.style.setProperty("--intro", String(ri));
        if (t > morphEnd) {
          introDone = true;
          try {
            sessionStorage.setItem("kx-intro", "1");
          } catch {}
        }
      }

      // hero scrolls away 1:1; its content fades before reaching the navbar
      const headTop = headTop0 - sy;
      const fade = s <= 0 ? 1 : range(headTop, 72 + 0.1 * d.hfs, headTop0 - 0.05 * d.hfs);
      css(heroInner.current!, "opacity", String(r3(fade)));
      css(heroInner.current!, "visibility", fade < 0.02 ? "hidden" : "visible");

      // ---- cards ----
      const a = eInOut(range(s, 0.02, 1.1));
      const b = eInOut(range(s, 1.5, 2.1));
      const cW = glide(range(s, 2.1, 2.7));
      const rot = -3 * eInOut(range(s, 2.7, 3.5));
      const order = [5, 2, 0, 1, 3, 4], at = [0.53, 0.6, 0.63, 0.7, 0.8, 0.86];
      let moving = false;
      cardEls.current.forEach((el, i) => {
        if (!el) return;
        let target = mix(fanPose(i, d), scatterPose(i, d), a);
        target = mix(target, pilePose(i, d), b);
        target = mix(target, wheelPose(i, rot, d), cW);
        if (s < 0.005 || reduced) {
          // intro: rise from below in a set order
          const oi = order.indexOf(i);
          if (oi >= 0 && !reduced) {
            const u = range(t, at[oi], at[oi] + 0.7);
            const e = backOut(u);
            target = [target[0], lerp(H + cw * 1.2, target[1], e), lerp(target[2] + 8, target[2], e), 1, u > 0 ? 1 : 0];
          }
          cardPose[i] = target;
          if (!introDone) moving = true;
        } else {
          // each card follows the scroll with a little lag (slightly different per card, so the deck feels alive)
          const kk = chase(0.11 + (i % 4) * 0.012, dt);
          const p = cardPose[i];
          for (let q = 0; q < 5; q++) {
            const dv = target[q] - p[q];
            if (Math.abs(dv) < (q < 2 ? 0.05 : 0.002)) p[q] = target[q];
            else {
              p[q] += dv * kk;
              moving = true;
            }
          }
        }
        const p = cardPose[i];
        const op = clamp(p[4]);
        css(el, "opacity", String(r3(op)));
        css(el, "visibility", op < 0.005 ? "hidden" : "visible");
        css(el, "transform", `translate3d(${r1(p[0])}px,${r1(p[1])}px,0) rotate(${r3(p[2])}deg) scale(${r3(p[3])})`);
      });
      settled = !moving;

      // ---- "From idea to post" block ----
      const pe = proc.current!;
      const po = range(s, 0.7, 1.0);
      css(pe, "opacity", String(r3(po)));
      css(pe, "visibility", po <= 0 ? "hidden" : "visible");
      if (s < 0.7) procAt = -1;
      else if (s > 1.0 && procAt < 0) procAt = t;
      const pt = procAt < 0 ? -1 : t - procAt;
      procWords.current.forEach((el, i) => {
        if (!el) return;
        const u = pt < 0 ? 0 : eOut(range(pt - i * 0.11, 0, 0.55));
        css(el, "opacity", String(r3(u)));
        css(el, "transform", `translate3d(0,${r3((1 - u) * 0.35)}em,0)`);
      });
      [[procSub.current, 0.7], [procBtn.current, 0.85]].forEach(([el, st]) => {
        const e = el as HTMLElement | null;
        if (!e) return;
        const u = pt < 0 ? 0 : eOut(range(pt, st as number, (st as number) + 0.5));
        css(e, "opacity", String(r3(u)));
        css(e, "transform", `translate3d(0,${r1((1 - u) * 8)}px,0)`);
      });
      procSettled = pt < 0 ? po <= 0 || po >= 1 : pt > 1.5;


      // ---- manifesto: one long line scrolls sideways ----
      const mp = clamp(-mrTop / Math.max(1, manH - H));
      const x0 = W * (d.mobile ? 0.08 : 0.06);
      const x = reduced ? 0 : lerp(x0, -(trackW - W * 0.9), mp);
      if (!reduced) css(trackEl, "transform", `translate3d(${r1(x)}px,-50%,0)`);
      if (items.length && !items[0].el.isConnected) measurePositions();
      if (mrTop < H * 0.65 || reduced) {
        for (const it of items) {
          if (!it.done && (reduced || it.left + x < W * (d.mobile ? 0.96 : 0.92))) {
            it.done = true;
            it.el.classList.add("kx-in");
          }
        }
      }
      setNavDark(!reduced && mrTop < 72 && mrBottom > 72);
    };

    let rz = 0;
    const onResize = () => {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(() => {
        const W = window.innerWidth, H = window.innerHeight;
        // phones: the address bar hiding/showing changes the height a little while scrolling; ignore that
        if (d.mobile && W === d.W && Math.abs(H - d.H) < d.H * 0.2) return;
        d = measureDims();
        setVars();
      });
    };
    // content below the story (fonts, images) can shift the manifesto's position: re-measure when the page grows
    let pm = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(pm);
      pm = requestAnimationFrame(measurePositions);
    });
    ro.observe(document.body);
    setVars();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize).catch(() => undefined);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rz);
      cancelAnimationFrame(pm);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("resize", onResize);
      document.documentElement.classList.remove("kx-nav-dark");
    };
    // units/deck come from props and do not change while mounted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, locale]);

  let wi = 0; // running index for the process words
  const words = (list: [string, boolean][], refs: React.RefObject<(HTMLSpanElement | null)[]>) =>
    list.map(([w, grey]) => {
      const idx = wi++;
      if (w === "CHIP")
        return (
          <span key="chip" ref={(el) => void (refs.current[idx] = el)} className="kx-chip">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={showcaseSrc("diwali")} alt="" />
          </span>
        );
      return (
        <Fragment key={`${w}-${idx}`}>
          <span ref={(el) => void (refs.current[idx] = el)} className={`inline-block ${grey ? "kx-grey" : ""}`}>{w}</span>{" "}
        </Fragment>
      );
    });

  const tag = (key: number, { t, bg, r, small, dot }: { t: string; bg: string; r: number; small?: boolean; dot?: boolean }) => (
    <span key={key} data-m className={`kx-tag kx-stk ${small ? "kx-tag-sm" : ""} ${hi ? "hindi" : ""}`} style={{ background: bg, "--r": `${r}deg` } as React.CSSProperties}>
      {t}
      {dot && <i className="kx-tag-dot" />}
    </span>
  );
  const mword = (key: number, w: string, grey?: boolean) => (
    <span key={key} data-m className={`kx-mw ${grey ? "kx-mgrey" : ""}`}>
      {hi ? <span className="kx-ch" style={{ "--i": 0 } as React.CSSProperties}>{w}</span> : w.split("").map((ch, i) => <span key={i} className="kx-ch" style={{ "--i": i } as React.CSSProperties}>{ch}</span>)}
    </span>
  );
  const sticker = (key: number, { s, r, size }: { s: number; r: number; size: number }) =>
    (
      <span key={key} data-m className="kx-stk kx-thumb" style={{ "--r": `${r}deg`, width: `${size * 1.05}em` } as React.CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={showcaseSrc(deck[(s + 6) % 12].key)} alt="" loading="lazy" />
      </span>
    );

  return (
    <>
      <section ref={root} className={`kx-story relative -mt-[72px] ${reduced ? "kx-reduced" : ""}`} style={{ height: reduced ? "100svh" : `${(STORY_SCREENS + 1) * 100}vh` }}>
        <h1 className="sr-only">{locale === "hi" ? "Kalavix: त्योहार पोस्टर और बिज़नेस पोस्ट बनाएँ" : "Kalavix: make festival posters and business posts"}. {c.headline}</h1>

        {/* ---------- hero (scrolls away over the pinned stage) ---------- */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[9] h-[100svh]">
          <div ref={heroInner} className="relative h-full">
            <div ref={heroCol} className="kx-hero-col">
              <div ref={holder} className={`kx-head ${hi ? "hindi" : ""}`} aria-hidden>
                {units.map((u, i) => (
                  <span key={i} ref={(el) => void (unitEls.current[i] = el)} className="kx-unit">{u}</span>
                ))}
                {PIXEL_ICONS.map((ic, j) => (
                  <span key={ic.name} ref={(el) => void (iconEls.current[j] = el)} className="kx-icon">
                    <PixelIcon rows={ic.rows} className="size-full" />
                  </span>
                ))}
              </div>
              <div ref={heroRest} className="kx-hero-rest">
                <p className={`kx-sub ${hi ? "hindi" : ""}`}>{labels.sub}</p>
                <div className="pointer-events-auto mt-[clamp(0.8rem,2.4svh,1.5rem)] flex w-full max-w-2xl flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1"><HeroSearch placeholder={labels.search} popularLabel={labels.popular} searchLabel={hi ? "खोजें" : "Search"} variant="light" /></div>
                  <Link href={startHref} className="kx-pill h-[clamp(3rem,7svh,4rem)] shrink-0 !rounded-2xl !px-6 max-sm:hidden">
                    {labels.start} <ArrowRight className="size-4" />
                  </Link>
                </div>
                <p className="kx-note mt-3 text-[13px] font-medium text-muted">{c.note(total)}</p>
              </div>
            </div>
            <div ref={kite} className="kx-kite" aria-hidden><KiteArt className="w-full" /></div>
          </div>
        </header>

        {/* ---------- pinned stage ---------- */}
        <div className="kx-stage">
          <div ref={proc} className={`kx-proc ${hi ? "hindi" : ""}`} style={{ opacity: 0 }}>
            <p className="kx-proc-h">
              {words(c.proc1, procWords)}
              <br />
              {words(c.proc2, procWords)}
            </p>
            <p ref={procSub} className="kx-proc-sub" style={{ opacity: 0 }}>{c.procSub}</p>
            <Link ref={procBtn} href="/templates" className="kx-pill kx-proc-btn" style={{ opacity: 0 }}>
              {labels.explore} <ArrowRight className="size-[1em]" />
            </Link>
          </div>

          <div className="kx-cards" aria-hidden>
            {deck.map((card, i) => (
              <div key={i} ref={(el) => void (cardEls.current[i] = el)} className="kx-card" style={{ opacity: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={showcaseSrc(card.key)} alt="" loading={i < 6 ? "eager" : "lazy"} decoding="async" />
                <span className="kx-card-cap">
                  <span className={`kx-card-title ${hi ? "hindi" : ""}`}>{hi ? card.titleHi : card.title}</span>
                  <span className="kx-card-tier"><Crown />{hi ? "प्रीमियम" : "Premium"}</span>
                </span>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* ---------- manifesto ---------- */}
      <section ref={man} className={`kx-man ${reduced ? "kx-reduced" : ""}`} style={{ height: reduced ? "auto" : "320vh" }}>
        <div className="kx-man-stage">
          <div ref={track} className={`kx-track ${hi ? "hindi" : ""}`}>
            <div className="kx-intro">
              <div className="kx-intro-row">{c.introA.map(([w, g], i) => mword(i, w, g))}</div>
              <div className="kx-intro-row">{c.introB.map(([w, g], i) => mword(i, w, g))}</div>
              <span data-m className="kx-tag kx-tag-sm kx-stk" style={{ background: "#FFD447", top: "-0.95em", left: 0, position: "absolute", "--r": "-6deg" } as React.CSSProperties}>{season ? (hi ? `${season} के लिए तैयार` : `${season} ready`) : c.tags[0]}</span>
              <span data-m className="kx-tag kx-tag-sm kx-stk" style={{ background: "#B9EBD5", top: "-1.1em", left: "4.2em", position: "absolute", "--r": "-4deg" } as React.CSSProperties}>{c.tags[1]}</span>
              <span data-m className="kx-tag kx-tag-sm kx-stk" style={{ background: "#FFD9B8", bottom: "-1em", left: "0.6em", position: "absolute", "--r": "4deg" } as React.CSSProperties}>{c.tags[2]}</span>
            </div>
            {MANIFESTO[locale].map((it, i) => {
              if ("w" in it) return mword(i, it.w, it.grey);
              if ("t" in it) return tag(i, it);
              if ("s" in it) return sticker(i, it);
              if ("d" in it) return <span key={i} data-m className="kx-stk" style={{ "--r": `${it.r}deg`, width: "1.1em" } as React.CSSProperties}><DiyaArt className="w-full" /></span>;
              if ("k" in it) return <span key={i} data-m className="kx-stk" style={{ "--r": "0deg", width: "0.34em" } as React.CSSProperties}><SparkleArt className="w-full" /></span>;
              return (
                <span key={i} className="kx-stack">
                  {it.stack.map((tg, j) => tag(j, tg))}
                </span>
              );
            })}
            <Link data-m href={startHref} className="kx-stk kx-man-cta" style={{ "--r": "0deg" } as React.CSSProperties}>
              {c.cta} <ArrowRight className="size-[0.8em]" />
            </Link>
            <span className="kx-spacer" />
          </div>
        </div>
      </section>
    </>
  );
}
