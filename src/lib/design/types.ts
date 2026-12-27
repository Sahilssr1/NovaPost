import { z } from "zod";

/**
 * DesignDoc — the editable, versioned document format shared by templates and
 * user designs. Every template is stored as structured layers, never as a flat
 * image. Bump DESIGN_SCHEMA_VERSION and add a migration in migrate.ts when the
 * shape changes.
 */
export const DESIGN_SCHEMA_VERSION = 1;

const color = z.string().max(64);

export const fillSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("solid"), color }),
  z.object({
    type: z.literal("linear"),
    angle: z.number(),
    stops: z.array(z.object({ offset: z.number().min(0).max(1), color })).min(2).max(8),
  }),
  z.object({
    type: z.literal("radial"),
    stops: z.array(z.object({ offset: z.number().min(0).max(1), color })).min(2).max(8),
  }),
]);
export type Fill = z.infer<typeof fillSchema>;

export const backgroundSchema = z.union([
  fillSchema,
  z.object({ type: z.literal("image"), src: z.string().max(2048), overlay: color.optional() }),
]);
export type Background = z.infer<typeof backgroundSchema>;

/** Semantic roles let "Add your business details" find and fill elements. */
export const BRAND_ROLES = [
  "brand.name",
  "brand.tagline",
  "brand.phone",
  "brand.whatsapp",
  "brand.website",
  "brand.email",
  "brand.address",
  "brand.social",
  "brand.logo",
] as const;
export type BrandRole = (typeof BRAND_ROLES)[number];

const animationSchema = z.object({
  type: z.enum(["none", "fade", "slide-up", "slide-left", "zoom", "pop", "spin"]),
  delayMs: z.number().min(0).max(60000),
  durationMs: z.number().min(50).max(60000),
});
export type Animation = z.infer<typeof animationSchema>;

const base = {
  id: z.string().max(64),
  name: z.string().max(120).optional(),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
  rotation: z.number().default(0),
  opacity: z.number().min(0).max(1).default(1),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(),
  groupId: z.string().max(64).optional(),
  role: z.enum(BRAND_ROLES).optional(),
  flipX: z.boolean().optional(),
  flipY: z.boolean().optional(),
  shadow: z
    .object({ color, blur: z.number().min(0).max(200), offsetX: z.number(), offsetY: z.number() })
    .optional(),
  stroke: z.object({ color, width: z.number().min(0).max(200) }).optional(),
  animation: animationSchema.optional(),
};

export const textElementSchema = z.object({
  ...base,
  type: z.literal("text"),
  text: z.string().max(5000),
  fontFamily: z.string().max(80),
  fontSize: z.number().min(4).max(2000),
  fontWeight: z.number().min(100).max(900).default(400),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  fill: fillSchema,
  align: z.enum(["left", "center", "right"]).default("left"),
  verticalAlign: z.enum(["top", "middle", "bottom"]).default("top"),
  lineHeight: z.number().min(0.5).max(4).default(1.2),
  letterSpacing: z.number().min(-20).max(200).default(0),
  uppercase: z.boolean().optional(),
  /** shrink the font so text always fits its box (business details, titles) */
  autoFit: z.boolean().optional(),
  background: z.object({ color, padding: z.number().min(0).max(200), radius: z.number().min(0) }).optional(),
  /** bends the text on a circle: 100 = full circle, positive arches up, negative down (lib/design/text-effects.ts) */
  curve: z.number().min(-100).max(100).optional(),
  /** ready-made look; `amount` is its strength (0…100) */
  effect: z.object({ type: z.enum(["lift", "outline", "hollow", "splice", "echo", "glitch", "neon"]), color: color.optional(), amount: z.number().min(0).max(100) }).optional(),
});

export const imageElementSchema = z.object({
  ...base,
  type: z.literal("image"),
  src: z.string().max(400000), // allows small data: URIs
  /** crop rectangle in source-image fractions (0..1) */
  crop: z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() }).optional(),
  cornerRadius: z.number().min(0).default(0),
  /** photo frame: the picture is cut to this shape (key from lib/design/frames.ts) */
  frame: z.string().max(40).optional(),
  /** template slot the user is expected to replace */
  placeholder: z.boolean().optional(),
  assetId: z.string().optional(),
  filters: z.object({ brightness: z.number().min(-1).max(1).optional(), grayscale: z.boolean().optional(), blur: z.number().min(0).max(40).optional(),
    contrast: z.number().min(-1).max(1).optional(), saturation: z.number().min(-1).max(1).optional(), warmth: z.number().min(-1).max(1).optional(), fade: z.number().min(0).max(1).optional(), sepia: z.number().min(0).max(1).optional(),
  }).optional(),
  /** paints every visible pixel in this colour (keeps the shape): recolours flat pictures such as an imported box */
  tint: z.string().max(40).optional(),
  /** set when this image is an animated (Lottie) sticker; `src` then holds a still poster frame */
  lottie: z
    .object({
      pack: z.string().max(40).optional(),
      src: z.string().max(2048).optional(),
      color: z.string().max(32).optional(),
      speed: z.number().min(0.25).max(4).optional(),
    })
    .optional(),
  /** set when this image is a QR code (what it encodes, so it can be edited) */
  qr: z
    .object({
      kind: z.enum(["upi", "whatsapp", "link", "phone", "text"]),
      fields: z.record(z.string(), z.string().max(900)).default({}),
      fg: z.string().max(32).default("#101828"),
      bg: z.string().max(32).default("#FFFFFF"),
    })
    .optional(),
});

export const shapeElementSchema = z.object({
  ...base,
  type: z.literal("shape"),
  shape: z.enum(["rect", "ellipse", "triangle", "star", "polygon", "line", "arrow", "ring", "path", "blob"]),
  fill: fillSchema,
  cornerRadius: z.number().min(0).default(0),
  sides: z.number().int().min(3).max(24).optional(),
  points: z.number().int().min(3).max(40).optional(),
  innerRatio: z.number().min(0.05).max(0.95).optional(),
  /** SVG path data drawn in a viewBox of pathBox × pathBox, scaled to the element */
  path: z.string().max(20000).optional(),
  pathBox: z.number().optional(),
});

export const iconElementSchema = z.object({
  ...base,
  type: z.literal("icon"),
  icon: z.string().max(120), // iconify name: "mdi:phone"
  color,
});

export const elementSchema = z.discriminatedUnion("type", [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
  iconElementSchema,
]);

export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type IconElement = z.infer<typeof iconElementSchema>;
export type DesignElement = z.infer<typeof elementSchema>;

export const pageSchema = z.object({
  id: z.string().max(64),
  background: backgroundSchema,
  elements: z.array(elementSchema).max(500),
  /** template this page was added from in the editor (it counts for the download price, see lib/template-price.ts) */
  templateId: z.string().max(64).optional(),
});
export type DesignPage = z.infer<typeof pageSchema>;

export const designDocSchema = z.object({
  schemaVersion: z.literal(DESIGN_SCHEMA_VERSION),
  width: z.number().int().min(16).max(8000),
  height: z.number().int().min(16).max(8000),
  /** set for video/reel templates; elements animate within this duration */
  durationMs: z.number().min(1000).max(60000).optional(),
  pages: z.array(pageSchema).min(1).max(50),
});
export type DesignDoc = z.infer<typeof designDocSchema>;

export function parseDesignDoc(input: unknown): DesignDoc {
  return designDocSchema.parse(input);
}
