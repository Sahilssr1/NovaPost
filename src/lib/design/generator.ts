import type { DesignDoc, DesignElement, Fill, TextElement, ShapeElement, Background } from "./types";
import { DESIGN_SCHEMA_VERSION } from "./types";
import { MOTIFS, type MotifKey } from "./motifs";

/**
 * Layout recipes that produce fully-layered, editable Kalavix originals.
 * Used by the seed library, the admin "generate" tool and the AI module
 * (the AI chooses copy + palette + layout; this module does the composition).
 */

export type Palette = {
  name: string;
  bg: string;
  bg2: string;
  ink: string; // main text on bg
  accent: string;
  accent2: string;
  soft: string; // light surface
  onAccent: string; // text on accent
};

export const PALETTES: Record<string, Palette> = {
  indigoCoral: { name: "Indigo Coral", bg: "#3328A5", bg2: "#1E1770", ink: "#FFFFFF", accent: "#FF665A", accent2: "#FFD447", soft: "#ECEAFF", onAccent: "#FFFFFF" },
  sunrise: { name: "Sunrise", bg: "#FFD447", bg2: "#FF9F43", ink: "#202124", accent: "#3328A5", accent2: "#FF665A", soft: "#FFF8DC", onAccent: "#FFFFFF" },
  mintFresh: { name: "Mint Fresh", bg: "#B9EBD5", bg2: "#7DD3B0", ink: "#12352A", accent: "#0F7B5C", accent2: "#FF665A", soft: "#F1FBF6", onAccent: "#FFFFFF" },
  diwali: { name: "Diwali Night", bg: "#4A0E2E", bg2: "#1F0614", ink: "#FFE8B0", accent: "#F7B32B", accent2: "#FF7A2F", soft: "#FFF4DA", onAccent: "#3A0A22" },
  holi: { name: "Holi Splash", bg: "#FF3D8B", bg2: "#7B2FF7", ink: "#FFFFFF", accent: "#FFE14D", accent2: "#21D4C4", soft: "#FFF0F7", onAccent: "#3A0A22" },
  eid: { name: "Eid Emerald", bg: "#0B4F3C", bg2: "#062A20", ink: "#F6E7B8", accent: "#D9B45A", accent2: "#9FE2C8", soft: "#F6F1E1", onAccent: "#062A20" },
  christmas: { name: "Festive Red", bg: "#B3122E", bg2: "#6E0A1C", ink: "#FFFFFF", accent: "#1F7A4D", accent2: "#FFD447", soft: "#FFF1F1", onAccent: "#FFFFFF" },
  tricolor: { name: "Tiranga", bg: "#FFFFFF", bg2: "#F4F4F4", ink: "#0B1F5C", accent: "#FF7F1F", accent2: "#138808", soft: "#FFF7EE", onAccent: "#FFFFFF" },
  saffron: { name: "Saffron Gold", bg: "#FF8A1F", bg2: "#E2560B", ink: "#FFFFFF", accent: "#FFE08A", accent2: "#7A1F0B", soft: "#FFF2E3", onAccent: "#5A1600" },
  royal: { name: "Royal Plum", bg: "#2B1145", bg2: "#14081F", ink: "#F5E6FF", accent: "#E8B04B", accent2: "#FF665A", soft: "#F6EEFF", onAccent: "#2B1145" },
  ocean: { name: "Ocean Breeze", bg: "#0A6EBD", bg2: "#053D6B", ink: "#FFFFFF", accent: "#5CE1E6", accent2: "#FFD447", soft: "#EAF6FF", onAccent: "#053D6B" },
  blush: { name: "Blush Studio", bg: "#FCE4E4", bg2: "#F6C1C1", ink: "#3D1A1A", accent: "#C2185B", accent2: "#3328A5", soft: "#FFF7F7", onAccent: "#FFFFFF" },
  charcoal: { name: "Charcoal Pop", bg: "#171923", bg2: "#0B0C12", ink: "#FAF9F6", accent: "#FFD447", accent2: "#FF665A", soft: "#2A2D3A", onAccent: "#171923" },
  forest: { name: "Forest Farm", bg: "#2F5D1E", bg2: "#1A3611", ink: "#F7F3D8", accent: "#E9C46A", accent2: "#F4A261", soft: "#F3F7E8", onAccent: "#1A3611" },
  cream: { name: "Warm Cream", bg: "#FAF9F6", bg2: "#F1EDE4", ink: "#202124", accent: "#FF665A", accent2: "#3328A5", soft: "#FFFFFF", onAccent: "#FFFFFF" },
  gold: { name: "Jewel Gold", bg: "#101418", bg2: "#000000", ink: "#F3E3B3", accent: "#C9A24A", accent2: "#F3E3B3", soft: "#1D232A", onAccent: "#101418" },
  medical: { name: "Care Blue", bg: "#E8F4FF", bg2: "#CDE6FF", ink: "#0B2B4C", accent: "#0A84FF", accent2: "#22C55E", soft: "#FFFFFF", onAccent: "#FFFFFF" },
  sikh: { name: "Kesari", bg: "#FF9933", bg2: "#E0701A", ink: "#16205C", accent: "#16205C", accent2: "#FFFFFF", soft: "#FFF3E6", onAccent: "#FFFFFF" },
};

export type LayoutKey = "spotlight" | "split" | "frame" | "bold" | "arch" | "card" | "sunburst" | "ticket";
export const LAYOUTS: LayoutKey[] = ["spotlight", "split", "frame", "bold", "arch", "card", "sunburst", "ticket"];

export type TemplateContent = {
  kicker?: string;
  headline: string;
  sub?: string;
  body?: string;
  cta?: string;
  badge?: string; // e.g. "50% OFF"
  icon?: string; // iconify name for industry motif
  motif?: MotifKey;
  hindi?: boolean;
};

export type GenerateInput = {
  width: number;
  height: number;
  layout: LayoutKey;
  palette: Palette;
  content: TemplateContent;
  fonts?: { display: string; body: string };
  brandFooter?: boolean;
  animated?: boolean;
};

let counter = 0;
const uid = (p = "el") => `${p}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const solid = (color: string): Fill => ({ type: "solid", color });
const linear = (a: string, b: string, angle = 135): Fill => ({ type: "linear", angle, stops: [{ offset: 0, color: a }, { offset: 1, color: b }] });

function text(p: Partial<TextElement> & Pick<TextElement, "x" | "y" | "width" | "height" | "text" | "fontSize">): TextElement {
  return {
    id: uid("txt"),
    type: "text",
    rotation: 0,
    opacity: 1,
    fontFamily: "Poppins",
    fontWeight: 600,
    fill: solid("#202124"),
    align: "center",
    verticalAlign: "middle",
    lineHeight: 1.15,
    letterSpacing: 0,
    ...p,
  };
}

function shape(p: Partial<ShapeElement> & Pick<ShapeElement, "x" | "y" | "width" | "height" | "shape">): ShapeElement {
  return { id: uid("shp"), type: "shape", rotation: 0, opacity: 1, fill: solid("#000"), cornerRadius: 0, ...p };
}

function placeholderImage(label: string, bg: string, fg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="${bg}"/><g fill="none" stroke="${fg}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity=".55"><rect x="190" y="200" width="220" height="170" rx="22"/><circle cx="250" cy="250" r="20"/><path d="M200 350l70-70 50 50 40-40 50 60"/></g><text x="300" y="430" font-family="Arial,sans-serif" font-size="34" font-weight="700" fill="${fg}" opacity=".7" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function motifElements(key: MotifKey | undefined, x: number, y: number, size: number, color: string, opacity = 1): DesignElement[] {
  if (!key) return [];
  const m = MOTIFS[key];
  return m.layers.map((layer, i) =>
    shape({
      name: `${m.name}${m.layers.length > 1 ? ` ${i + 1}` : ""}`,
      shape: "path",
      path: layer.path,
      pathBox: m.box,
      x,
      y,
      width: size,
      height: size,
      fill: solid(layer.color ?? color),
      opacity: (layer.opacity ?? 1) * opacity,
    }),
  );
}

function footer(W: number, H: number, pal: Palette, s: number, fonts: { display: string; body: string }, hindi: boolean): DesignElement[] {
  const h = Math.round(Math.max(120 * s, H * 0.1));
  const y = H - h;
  const landscape = W / H > 1.4;
  const pad = 40 * s;
  const logo = h * 0.62;
  const groupId = uid("grp");
  const els: DesignElement[] = [
    shape({ name: "Footer band", shape: "rect", x: 0, y, width: W, height: h, fill: solid(pal.soft), groupId }),
    {
      id: uid("img"),
      type: "image",
      name: "Logo",
      role: "brand.logo",
      placeholder: true,
      src: placeholderImage("LOGO", pal.accent, pal.onAccent),
      x: pad,
      y: y + (h - logo) / 2,
      width: logo,
      height: logo,
      rotation: 0,
      opacity: 1,
      cornerRadius: logo / 2,
      groupId,
    },
    text({
      name: "Business name",
      role: "brand.name",
      text: hindi ? "आपका बिज़नेस नाम" : "Your Business Name",
      x: pad + logo + 20 * s,
      y: y + h * 0.14,
      width: landscape ? W * 0.4 : W * 0.5,
      height: h * 0.42,
      fontSize: 34 * s,
      fontWeight: 700,
      fontFamily: hindi ? "Mukta" : fonts.body,
      align: "left",
      fill: solid(pal.bg === pal.soft ? pal.accent : darkest(pal)),
      autoFit: true,
      groupId,
    }),
    text({
      name: "Address",
      role: "brand.address",
      text: hindi ? "आपका पता, शहर" : "Shop address, City",
      x: pad + logo + 20 * s,
      y: y + h * 0.54,
      width: landscape ? W * 0.4 : W * 0.5,
      height: h * 0.3,
      fontSize: 22 * s,
      fontWeight: 500,
      fontFamily: hindi ? "Mukta" : fonts.body,
      align: "left",
      fill: solid("#55565C"),
      autoFit: true,
      groupId,
    }),
    {
      id: uid("ico"),
      type: "icon",
      name: "Phone icon",
      icon: "ph:phone-call-fill",
      color: pal.accent,
      x: W - pad - W * 0.3 - 44 * s,
      y: y + h * 0.18,
      width: 34 * s,
      height: 34 * s,
      rotation: 0,
      opacity: 1,
      groupId,
    },
    text({
      name: "Phone",
      role: "brand.phone",
      text: "+91 98765 43210",
      x: W - pad - W * 0.3,
      y: y + h * 0.12,
      width: W * 0.3,
      height: h * 0.42,
      fontSize: 28 * s,
      fontWeight: 700,
      fontFamily: fonts.body,
      align: "right",
      fill: solid(darkest(pal)),
      autoFit: true,
      groupId,
    }),
    text({
      name: "Website",
      role: "brand.website",
      text: "www.yourbusiness.in",
      x: W - pad - W * 0.3,
      y: y + h * 0.54,
      width: W * 0.3,
      height: h * 0.3,
      fontSize: 22 * s,
      fontWeight: 500,
      fontFamily: fonts.body,
      align: "right",
      fill: solid("#55565C"),
      autoFit: true,
      groupId,
    }),
  ];
  return els;
}

function darkest(p: Palette) {
  // pick a readable dark colour for light footer surfaces
  return lum(p.bg) < 0.35 ? p.bg : lum(p.ink) < 0.35 ? p.ink : "#202124";
}

export function lum(hex: string): number {
  const h = hex.replace("#", "");
  if (h.length < 6) return 0.5;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function animate(els: DesignElement[]): DesignElement[] {
  const kinds = ["slide-up", "fade", "zoom", "pop", "slide-left"] as const;
  return els.map((el, i) => ({
    ...el,
    animation: { type: el.type === "shape" && i === 0 ? "fade" : kinds[i % kinds.length], delayMs: 150 + i * 220, durationMs: 700 },
  }));
}

export function generateDesign(input: GenerateInput): DesignDoc {
  const { width: W, height: H, layout, palette: pal, content: c } = input;
  const hindi = !!c.hindi;
  const fonts = input.fonts ?? (hindi ? { display: "Rozha One", body: "Mukta" } : { display: "Bricolage Grotesque", body: "Poppins" });
  const s = Math.min(W, H) / 1080;
  const landscape = W / H > 1.4;
  const footerOn = input.brandFooter !== false;
  const footerH = footerOn ? Math.round(Math.max(120 * s, H * 0.1)) : 0;
  const usableH = H - footerH;
  let bg: Background = { type: "solid", color: pal.bg };
  const els: DesignElement[] = [];

  const headlineFont = { fontFamily: fonts.display, fontWeight: fonts.display === "Bricolage Grotesque" ? 800 : 400 };

  switch (layout) {
    case "spotlight": {
      bg = linear(pal.bg, pal.bg2, 160);
      const r = landscape ? usableH * 0.85 : W * 0.78;
      const cx = landscape ? W * 0.72 : W / 2;
      const cy = landscape ? usableH / 2 : usableH * 0.34;
      els.push(shape({ name: "Glow", shape: "ellipse", x: cx - r / 2, y: cy - r / 2, width: r, height: r, fill: { type: "radial", stops: [{ offset: 0, color: pal.accent }, { offset: 1, color: pal.bg + "00" }] }, opacity: 0.55 }));
      els.push(...motifElements(c.motif, cx - r * 0.28, cy - r * 0.28, r * 0.56, pal.accent));
      if (!c.motif && c.icon) els.push({ id: uid("ico"), type: "icon", name: "Icon", icon: c.icon, color: pal.accent, x: cx - r * 0.2, y: cy - r * 0.2, width: r * 0.4, height: r * 0.4, rotation: 0, opacity: 1 });
      const tx = landscape ? 70 * s : 60 * s;
      const tw = landscape ? W * 0.5 : W - 120 * s;
      const ty = landscape ? usableH * 0.18 : usableH * 0.62;
      if (c.kicker) els.push(text({ name: "Kicker", text: c.kicker, x: tx, y: ty - 70 * s, width: tw, height: 50 * s, fontSize: 30 * s, fontFamily: fonts.body, fontWeight: 600, letterSpacing: hindi ? 0 : 4 * s, uppercase: !hindi, fill: solid(pal.accent), align: landscape ? "left" : "center" }));
      els.push(text({ name: "Headline", text: c.headline, x: tx, y: ty, width: tw, height: (landscape ? 260 : 190) * s, fontSize: (landscape ? 96 : 104) * s, ...headlineFont, fill: solid(pal.ink), align: landscape ? "left" : "center", autoFit: true, lineHeight: 1.05 }));
      if (c.sub) els.push(text({ name: "Subtitle", text: c.sub, x: tx, y: ty + (landscape ? 270 : 200) * s, width: tw, height: 90 * s, fontSize: 34 * s, fontFamily: fonts.body, fontWeight: 400, fill: solid(pal.ink), opacity: 0.9, align: landscape ? "left" : "center", autoFit: true }));
      break;
    }
    case "split": {
      bg = { type: "solid", color: pal.soft };
      const panelW = landscape ? W * 0.52 : W;
      const panelH = landscape ? usableH : usableH * 0.5;
      els.push(shape({ name: "Colour panel", shape: "rect", x: 0, y: 0, width: panelW, height: panelH, fill: linear(pal.bg, pal.bg2, 120) }));
      const imgX = landscape ? W * 0.56 : W * 0.08;
      const imgY = landscape ? usableH * 0.1 : usableH * 0.44;
      const imgW = landscape ? W * 0.38 : W * 0.84;
      const imgH = landscape ? usableH * 0.8 : usableH * 0.5;
      els.push(shape({ name: "Accent block", shape: "rect", x: imgX + 24 * s, y: imgY + 24 * s, width: imgW, height: imgH, cornerRadius: 36 * s, fill: solid(pal.accent2) }));
      els.push({ id: uid("img"), type: "image", name: "Photo", placeholder: true, src: placeholderImage("Add your photo", pal.soft, pal.bg), x: imgX, y: imgY, width: imgW, height: imgH, rotation: 0, opacity: 1, cornerRadius: 36 * s });
      const tx = 60 * s;
      const tw = panelW - 120 * s;
      if (c.kicker) els.push(text({ name: "Kicker", text: c.kicker, x: tx, y: 60 * s, width: tw, height: 46 * s, fontSize: 28 * s, fontFamily: fonts.body, letterSpacing: hindi ? 0 : 3 * s, uppercase: !hindi, align: "left", fill: solid(pal.accent2) }));
      els.push(text({ name: "Headline", text: c.headline, x: tx, y: 115 * s, width: tw, height: (landscape ? 300 : 210) * s, fontSize: 92 * s, ...headlineFont, align: "left", verticalAlign: "top", fill: solid(pal.ink), autoFit: true, lineHeight: 1.02 }));
      if (c.sub && landscape) els.push(text({ name: "Subtitle", text: c.sub, x: tx, y: 430 * s, width: tw, height: 110 * s, fontSize: 32 * s, fontFamily: fonts.body, fontWeight: 400, align: "left", verticalAlign: "top", fill: solid(pal.ink), autoFit: true }));
      if (c.cta) {
        const by = landscape ? usableH - 150 * s : panelH - 40 * s - 70 * s;
        if (!landscape || by > 560 * s) {
          els.push(shape({ name: "CTA button", shape: "rect", x: tx, y: by, width: 300 * s, height: 76 * s, cornerRadius: 38 * s, fill: solid(pal.accent) }));
          els.push(text({ name: "CTA label", text: c.cta, x: tx, y: by, width: 300 * s, height: 76 * s, fontSize: 30 * s, fontFamily: fonts.body, fontWeight: 700, fill: solid(pal.onAccent) }));
        }
      }
      break;
    }
    case "frame": {
      bg = { type: "solid", color: pal.bg };
      const m = 40 * s;
      els.push(shape({ name: "Frame", shape: "rect", x: m, y: m, width: W - 2 * m, height: usableH - 2 * m + (footerOn ? m : 0), fill: solid("#00000000"), stroke: { color: pal.accent, width: 4 * s }, cornerRadius: 24 * s }));
      const corner = 120 * s;
      for (const [x, y] of [[m - corner * 0.35, m - corner * 0.35], [W - m - corner * 0.65, m - corner * 0.35]]) {
        els.push(shape({ name: "Corner star", shape: "star", points: 8, innerRatio: 0.42, x, y, width: corner, height: corner, fill: solid(pal.accent) }));
      }
      const msz = landscape ? usableH * 0.34 : W * 0.34;
      els.push(...motifElements(c.motif, W / 2 - msz / 2, usableH * (landscape ? 0.08 : 0.1), msz, pal.accent));
      if (!c.motif && c.icon) els.push({ id: uid("ico"), type: "icon", name: "Icon", icon: c.icon, color: pal.accent, x: W / 2 - msz * 0.35, y: usableH * 0.12, width: msz * 0.7, height: msz * 0.7, rotation: 0, opacity: 1 });
      const ty = usableH * (landscape ? 0.48 : 0.46);
      if (c.kicker) els.push(text({ name: "Kicker", text: c.kicker, x: 100 * s, y: ty - 60 * s, width: W - 200 * s, height: 50 * s, fontSize: 32 * s, fontFamily: hindi ? fonts.body : "Great Vibes", fontWeight: 400, fill: solid(pal.accent) }));
      els.push(text({ name: "Headline", text: c.headline, x: 90 * s, y: ty, width: W - 180 * s, height: 200 * s, fontSize: 100 * s, fontFamily: hindi ? fonts.display : "Cinzel", fontWeight: 700, fill: solid(pal.ink), autoFit: true, lineHeight: 1.05 }));
      if (c.sub) els.push(text({ name: "Message", text: c.sub, x: 120 * s, y: ty + 210 * s, width: W - 240 * s, height: 120 * s, fontSize: 32 * s, fontFamily: fonts.body, fontWeight: 400, fill: solid(pal.ink), opacity: 0.88, autoFit: true, lineHeight: 1.35 }));
      break;
    }
    case "bold": {
      bg = { type: "solid", color: pal.bg };
      els.push(shape({ name: "Diagonal stripe", shape: "rect", x: -W * 0.2, y: usableH * 0.52, width: W * 1.5, height: 150 * s, rotation: -8, fill: solid(pal.accent) }));
      els.push(shape({ name: "Dot", shape: "ellipse", x: W * 0.7, y: -W * 0.15, width: W * 0.5, height: W * 0.5, fill: solid(pal.accent2), opacity: 0.9 }));
      if (c.kicker) els.push(text({ name: "Kicker", text: c.kicker, x: 60 * s, y: 70 * s, width: W * 0.6, height: 50 * s, fontSize: 30 * s, fontFamily: fonts.body, fontWeight: 700, uppercase: !hindi, letterSpacing: hindi ? 0 : 3 * s, align: "left", fill: solid(pal.ink) }));
      els.push(text({ name: "Headline", text: hindi ? c.headline : c.headline.toUpperCase(), x: 60 * s, y: 140 * s, width: landscape ? W * 0.6 : W - 120 * s, height: usableH * 0.38, fontSize: 150 * s, fontFamily: hindi ? fonts.display : "Anton", fontWeight: 400, align: "left", verticalAlign: "top", fill: solid(pal.ink), autoFit: true, lineHeight: 0.98 }));
      if (c.sub) els.push(text({ name: "Stripe text", text: c.sub, x: 0, y: usableH * 0.52 + 20 * s, width: W, height: 110 * s, rotation: -8, fontSize: 44 * s, fontFamily: fonts.body, fontWeight: 800, fill: solid(pal.onAccent), autoFit: true }));
      if (c.badge) {
        const b = (landscape ? usableH * 0.42 : W * 0.34);
        const bx = W - b - 50 * s;
        const by = usableH - b - 30 * s;
        els.push(shape({ name: "Offer burst", shape: "star", points: 16, innerRatio: 0.82, x: bx, y: by, width: b, height: b, fill: solid(pal.accent2), rotation: 8 }));
        els.push(text({ name: "Offer", text: c.badge, x: bx + b * 0.12, y: by + b * 0.12, width: b * 0.76, height: b * 0.76, rotation: 8, fontSize: 70 * s, fontFamily: hindi ? fonts.display : "Anton", fontWeight: 400, fill: solid(pal.bg), autoFit: true, lineHeight: 0.95 }));
      }
      if (c.cta) {
        const by = usableH - 130 * s;
        els.push(shape({ name: "CTA button", shape: "rect", x: 60 * s, y: by, width: 340 * s, height: 80 * s, cornerRadius: 40 * s, fill: solid(pal.ink) }));
        els.push(text({ name: "CTA label", text: c.cta, x: 60 * s, y: by, width: 340 * s, height: 80 * s, fontSize: 30 * s, fontFamily: fonts.body, fontWeight: 700, fill: solid(pal.bg) }));
      }
      break;
    }
    case "arch": {
      bg = linear(pal.soft, pal.bg === pal.soft ? pal.bg2 : pal.soft, 180);
      const aw = landscape ? W * 0.36 : W * 0.7;
      const ah = landscape ? usableH * 0.84 : usableH * 0.56;
      const ax = landscape ? W * 0.58 : (W - aw) / 2;
      const ay = landscape ? usableH * 0.08 : 60 * s;
      els.push(shape({ name: "Arch backdrop", shape: "rect", x: ax - 18 * s, y: ay - 18 * s, width: aw + 36 * s, height: ah + 36 * s, cornerRadius: (aw + 36 * s) / 2, fill: solid(pal.accent) }));
      els.push({ id: uid("img"), type: "image", name: "Photo", placeholder: true, src: placeholderImage("Your product", pal.bg, pal.soft), x: ax, y: ay, width: aw, height: ah, rotation: 0, opacity: 1, cornerRadius: aw / 2 });
      const tx = landscape ? 70 * s : 60 * s;
      const tw = landscape ? W * 0.48 : W - 120 * s;
      const ty = landscape ? usableH * 0.2 : ay + ah + 40 * s;
      els.push(text({ name: "Headline", text: c.headline, x: tx, y: ty, width: tw, height: 150 * s, fontSize: 84 * s, fontFamily: hindi ? fonts.display : "Playfair Display", fontWeight: 700, fill: solid(pal.bg === pal.soft ? pal.accent2 : pal.bg), align: landscape ? "left" : "center", autoFit: true }));
      if (c.sub) els.push(text({ name: "Subtitle", text: c.sub, x: tx, y: ty + 150 * s, width: tw, height: 80 * s, fontSize: 32 * s, fontFamily: fonts.body, fontWeight: 400, fill: solid("#3A3B40"), align: landscape ? "left" : "center", autoFit: true }));
      break;
    }
    case "card": {
      bg = { type: "solid", color: pal.soft };
      const m = 56 * s;
      const ch = usableH - 2 * m + (footerOn ? m * 0.6 : 0);
      els.push(shape({ name: "Card", shape: "rect", x: m, y: m, width: W - 2 * m, height: ch, cornerRadius: 48 * s, fill: linear(pal.bg, pal.bg2, 150), shadow: { color: "#00000030", blur: 40 * s, offsetX: 0, offsetY: 18 * s } }));
      const ic = 150 * s;
      els.push(shape({ name: "Icon circle", shape: "ellipse", x: m + 50 * s, y: m + 50 * s, width: ic, height: ic, fill: solid(pal.accent) }));
      if (c.icon) els.push({ id: uid("ico"), type: "icon", name: "Icon", icon: c.icon, color: pal.onAccent, x: m + 50 * s + ic * 0.22, y: m + 50 * s + ic * 0.22, width: ic * 0.56, height: ic * 0.56, rotation: 0, opacity: 1 });
      else els.push(...motifElements(c.motif, m + 50 * s + ic * 0.15, m + 50 * s + ic * 0.15, ic * 0.7, pal.onAccent));
      const tx = m + 50 * s;
      const tw = W - 2 * m - 100 * s;
      els.push(text({ name: "Headline", text: c.headline, x: tx, y: m + 230 * s, width: tw, height: 200 * s, fontSize: 88 * s, ...headlineFont, align: "left", verticalAlign: "top", fill: solid(pal.ink), autoFit: true, lineHeight: 1.04 }));
      if (c.body || c.sub) els.push(text({ name: "Details", text: c.body ?? c.sub ?? "", x: tx, y: m + 450 * s, width: tw, height: Math.max(80 * s, ch - 560 * s), fontSize: 34 * s, fontFamily: fonts.body, fontWeight: 400, align: "left", verticalAlign: "top", fill: solid(pal.ink), opacity: 0.92, lineHeight: 1.45, autoFit: true }));
      if (c.badge) els.push(text({ name: "Badge", text: c.badge, x: W - m - 330 * s, y: m + 60 * s, width: 280 * s, height: 70 * s, fontSize: 30 * s, fontFamily: fonts.body, fontWeight: 800, fill: solid(pal.onAccent), background: { color: pal.accent2, padding: 14 * s, radius: 35 * s } }));
      break;
    }
    case "sunburst": {
      bg = { type: "radial", stops: [{ offset: 0, color: pal.bg }, { offset: 1, color: pal.bg2 }] };
      const R = Math.max(W, H) * 1.3;
      els.push(shape({ name: "Rays", shape: "star", points: 24, innerRatio: 0.08, x: W / 2 - R / 2, y: usableH * 0.4 - R / 2, width: R, height: R, fill: solid(pal.accent), opacity: 0.12 }));
      for (let i = 0; i < 14; i++) {
        const d = (10 + ((i * 37) % 22)) * s;
        els.push(shape({ name: "Sparkle", shape: "star", points: 4, innerRatio: 0.3, x: ((i * 173) % 100) / 100 * (W - d), y: ((i * 97) % 100) / 100 * (usableH * 0.9), width: d * 2, height: d * 2, fill: solid(i % 2 ? pal.accent : pal.accent2), opacity: 0.85 }));
      }
      const msz = landscape ? usableH * 0.42 : W * 0.42;
      els.push(...motifElements(c.motif, W / 2 - msz / 2, usableH * 0.1, msz, pal.accent));
      if (!c.motif && c.icon) els.push({ id: uid("ico"), type: "icon", name: "Icon", icon: c.icon, color: pal.accent, x: W / 2 - msz * 0.3, y: usableH * 0.14, width: msz * 0.6, height: msz * 0.6, rotation: 0, opacity: 1 });
      const ty = usableH * 0.55;
      if (c.kicker) els.push(text({ name: "Kicker", text: c.kicker, x: 80 * s, y: ty - 64 * s, width: W - 160 * s, height: 56 * s, fontSize: 36 * s, fontFamily: fonts.body, fontWeight: 600, fill: solid(pal.accent) }));
      els.push(text({ name: "Headline", text: c.headline, x: 70 * s, y: ty, width: W - 140 * s, height: 190 * s, fontSize: 110 * s, ...headlineFont, fill: solid(pal.ink), autoFit: true, shadow: { color: "#00000055", blur: 18 * s, offsetX: 0, offsetY: 6 * s }, lineHeight: 1.02 }));
      if (c.sub) els.push(text({ name: "Message", text: c.sub, x: 110 * s, y: ty + 200 * s, width: W - 220 * s, height: Math.min(130 * s, usableH - ty - 210 * s), fontSize: 32 * s, fontFamily: fonts.body, fontWeight: 400, fill: solid(pal.ink), opacity: 0.9, autoFit: true, lineHeight: 1.35 }));
      break;
    }
    case "ticket": {
      bg = { type: "solid", color: pal.bg };
      const m = 60 * s;
      const th = usableH - 2 * m;
      els.push(shape({ name: "Ticket", shape: "rect", x: m, y: m, width: W - 2 * m, height: th, cornerRadius: 30 * s, fill: solid(pal.soft) }));
      const notch = 70 * s;
      const ny = m + th * 0.62 - notch / 2;
      els.push(shape({ name: "Notch left", shape: "ellipse", x: m - notch / 2, y: ny, width: notch, height: notch, fill: solid(pal.bg) }));
      els.push(shape({ name: "Notch right", shape: "ellipse", x: W - m - notch / 2, y: ny, width: notch, height: notch, fill: solid(pal.bg) }));
      els.push(shape({ name: "Perforation", shape: "line", x: m + notch, y: ny + notch / 2, width: W - 2 * m - 2 * notch, height: 4 * s, fill: solid(pal.bg), opacity: 0.5 }));
      if (c.kicker) els.push(text({ name: "Kicker", text: c.kicker, x: m + 40 * s, y: m + 50 * s, width: W - 2 * m - 80 * s, height: 50 * s, fontSize: 30 * s, fontFamily: fonts.body, fontWeight: 700, uppercase: !hindi, letterSpacing: hindi ? 0 : 4 * s, fill: solid(pal.accent2 === "#FFFFFF" ? pal.accent : pal.accent2) }));
      els.push(text({ name: "Headline", text: c.headline, x: m + 40 * s, y: m + 110 * s, width: W - 2 * m - 80 * s, height: th * 0.62 - 180 * s, fontSize: 104 * s, ...headlineFont, fill: solid(pal.bg), autoFit: true, lineHeight: 1.02 }));
      if (c.badge || c.sub) els.push(text({ name: "Offer", text: c.badge ?? c.sub ?? "", x: m + 40 * s, y: ny + notch, width: W - 2 * m - 80 * s, height: th * 0.38 - notch - 30 * s, fontSize: 80 * s, fontFamily: hindi ? fonts.display : "Anton", fontWeight: 400, fill: solid(pal.accent), autoFit: true }));
      break;
    }
  }

  if (footerOn) els.push(...footer(W, H, pal, s, fonts, hindi));
  return {
    schemaVersion: DESIGN_SCHEMA_VERSION,
    width: W,
    height: H,
    ...(input.animated ? { durationMs: 6000 } : {}),
    pages: [{ id: uid("page"), background: bg, elements: input.animated ? animate(els) : els }],
  };
}

export function blankDesign(width: number, height: number, video = false): DesignDoc {
  return {
    schemaVersion: DESIGN_SCHEMA_VERSION,
    width,
    height,
    ...(video ? { durationMs: 6000 } : {}),
    pages: [{ id: uid("page"), background: { type: "solid", color: "#FFFFFF" }, elements: [] }],
  };
}
