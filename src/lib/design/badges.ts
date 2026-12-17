/**
 * Badges & labels (drawn for Kalavix) in a 100×100 box: sale bursts, ribbons,
 * price tags, buttons, frames. Each layer becomes a recolourable path shape and
 * an optional label becomes editable text, all grouped together.
 */
import { circle, star, type Motif } from "./motifs";

export type BadgeLabel = {
  text: string;
  /** text box inside the 100×100 box */
  x: number;
  y: number;
  w: number;
  h: number;
  /** font size in box units */
  size: number;
  font: string;
  weight: number;
  color: string;
};

export type Badge = Motif & { label?: BadgeLabel };

const W = "#FFFFFF";

export const BADGES: Record<string, Badge> = {
  saleBurst: {
    name: "Sale burst",
    box: 100,
    layers: [{ path: star(50, 50, 49, 41, 20) }, { path: circle(50, 50, 37), color: W, opacity: 0.16 }],
    label: { text: "SALE", x: 14, y: 30, w: 72, h: 40, size: 26, font: "Bebas Neue", weight: 400, color: W },
  },
  seal: {
    name: "Seal",
    box: 100,
    layers: [{ path: star(50, 50, 48, 44, 28) }, { path: circle(50, 50, 39), color: W, opacity: 0.9 }, { path: circle(50, 50, 35) }],
    label: { text: "NEW", x: 18, y: 34, w: 64, h: 32, size: 20, font: "Archivo Black", weight: 400, color: W },
  },
  discount: {
    name: "Discount circle",
    box: 100,
    layers: [{ path: circle(50, 50, 47) }, { path: circle(50, 50, 41), color: W, opacity: 0.35 }, { path: circle(50, 50, 38) }],
    label: { text: "50% OFF", x: 16, y: 26, w: 68, h: 48, size: 17, font: "Archivo Black", weight: 400, color: W },
  },
  ribbon: {
    name: "Ribbon",
    box: 100,
    layers: [
      { path: "M2 44H20V68H2L9 56Z M80 44H98L91 56L98 68H80Z", opacity: 0.7 },
      { path: "M12 36H88V60H12Z" },
      { path: "M12 60L20 68V60Z M88 60L80 68V60Z", color: "#000000", opacity: 0.35 },
    ],
    label: { text: "SPECIAL OFFER", x: 12, y: 36, w: 76, h: 24, size: 8.5, font: "Poppins", weight: 700, color: W },
  },
  priceTag: {
    name: "Price tag",
    box: 100,
    layers: [{ path: "M10 30H68L92 50L68 70H10Q4 70 4 64V36Q4 30 10 30Z" }, { path: circle(72, 50, 4), color: W }],
    label: { text: "₹499", x: 6, y: 32, w: 60, h: 36, size: 17, font: "Poppins", weight: 800, color: W },
  },
  button: {
    name: "Button",
    box: 100,
    layers: [{ path: "M16 38H84A12 12 0 0 1 84 62H16A12 12 0 0 1 16 38Z" }],
    label: { text: "Shop now", x: 8, y: 38, w: 84, h: 24, size: 9.5, font: "Poppins", weight: 600, color: W },
  },
  bubble: {
    name: "Speech bubble",
    box: 100,
    layers: [{ path: "M12 12H88Q96 12 96 20V60Q96 68 88 68H42L24 88L28 68H12Q4 68 4 60V20Q4 12 12 12Z" }],
    label: { text: "Hurry up!", x: 8, y: 16, w: 84, h: 48, size: 12, font: "Poppins", weight: 700, color: W },
  },
  tagCorner: {
    name: "Label",
    box: 100,
    layers: [{ path: "M4 36H86L96 50L86 64H4L12 50Z" }],
    label: { text: "LIMITED TIME", x: 12, y: 36, w: 74, h: 28, size: 9, font: "Poppins", weight: 700, color: W },
  },
  frame: {
    name: "Corner frame",
    box: 100,
    layers: [{ path: "M4 4H32V10H10V32H4Z M68 4H96V32H90V10H68Z M4 68H10V90H32V96H4Z M90 68H96V96H68V90H90Z" }],
  },
  sparkles: {
    name: "Sparkles",
    box: 100,
    layers: [{ path: star(32, 60, 28, 6, 4) + star(72, 26, 16, 4, 4) + star(76, 76, 10, 3, 4) }],
  },
  wave: {
    name: "Wave divider",
    box: 100,
    layers: [{ path: "M0 52Q12.5 40 25 52T50 52T75 52T100 52V62Q87.5 50 75 62T50 62T25 62T0 62Z" }],
  },
  swoosh: {
    name: "Underline",
    box: 100,
    layers: [{ path: "M4 62Q50 38 96 54Q52 50 6 70Z" }],
  },
};

export const BADGE_KEYS = Object.keys(BADGES);
