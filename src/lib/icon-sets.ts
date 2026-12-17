/**
 * Open-licensed Iconify sets offered in the editor (safe for client and server).
 * kind: "icon" = one colour (recolourable), "emoji" / "sticker" = full colour.
 * Only sets whose licence allows use inside a design tool without per-design
 * attribution (MIT / ISC / Apache-2.0) are listed.
 */
export type IconKind = "icon" | "emoji" | "sticker";

export const ICON_SETS: Record<string, { name: string; license: string; kind: IconKind }> = {
  ph: { name: "Phosphor", license: "MIT", kind: "icon" },
  tabler: { name: "Tabler Icons", license: "MIT", kind: "icon" },
  mdi: { name: "Material Design Icons", license: "APACHE-2.0", kind: "icon" },
  lucide: { name: "Lucide", license: "ISC", kind: "icon" },
  "material-symbols": { name: "Material Symbols", license: "APACHE-2.0", kind: "icon" },
  noto: { name: "Noto Emoji (Google)", license: "APACHE-2.0", kind: "emoji" },
  "fluent-emoji-flat": { name: "Fluent Emoji Flat (Microsoft)", license: "MIT", kind: "emoji" },
  "fluent-emoji": { name: "Fluent Emoji (Microsoft)", license: "MIT", kind: "sticker" },
  "flat-color-icons": { name: "Flat Color Icons", license: "MIT", kind: "sticker" },
};

export const setPrefixes = (kind?: IconKind) =>
  Object.entries(ICON_SETS)
    .filter(([, s]) => !kind || s.kind === kind)
    .map(([p]) => p);

/** True when the icon keeps its own colours (emoji / stickers), so a colour picker does nothing. */
export function isMulticolorIcon(name: string): boolean {
  const prefix = name.split(":")[0];
  const set = ICON_SETS[prefix];
  return !!set && set.kind !== "icon";
}
