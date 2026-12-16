/**
 * Curated Google Fonts (all SIL Open Font License — free for commercial use).
 * "devanagari" fonts render Hindi/Marathi text; "gujarati", "tamil" and "bengali" fonts render those scripts.
 */
export type FontDef = { family: string; weights: number[]; category: "sans" | "serif" | "display" | "script" | "devanagari" | "gujarati" | "tamil" | "bengali" };

export const FONTS: FontDef[] = [
  { family: "Poppins", weights: [400, 500, 600, 700, 800], category: "sans" },
  { family: "Inter", weights: [400, 500, 600, 700, 800], category: "sans" },
  { family: "Montserrat", weights: [400, 600, 700, 800, 900], category: "sans" },
  { family: "Bricolage Grotesque", weights: [400, 600, 700, 800], category: "display" },
  { family: "Space Grotesk", weights: [400, 500, 700], category: "sans" },
  { family: "Anton", weights: [400], category: "display" },
  { family: "Bebas Neue", weights: [400], category: "display" },
  { family: "Archivo Black", weights: [400], category: "display" },
  { family: "Righteous", weights: [400], category: "display" },
  { family: "Playfair Display", weights: [400, 600, 700, 900], category: "serif" },
  { family: "DM Serif Display", weights: [400], category: "serif" },
  { family: "Cormorant Garamond", weights: [400, 600, 700], category: "serif" },
  { family: "Cinzel", weights: [400, 600, 700], category: "serif" },
  { family: "Great Vibes", weights: [400], category: "script" },
  { family: "Dancing Script", weights: [400, 700], category: "script" },
  { family: "Pacifico", weights: [400], category: "script" },
  { family: "Mukta", weights: [400, 600, 700, 800], category: "devanagari" },
  { family: "Hind", weights: [400, 500, 600, 700], category: "devanagari" },
  { family: "Baloo 2", weights: [400, 600, 700, 800], category: "devanagari" },
  { family: "Noto Sans Devanagari", weights: [400, 600, 700, 800], category: "devanagari" },
  { family: "Tiro Devanagari Hindi", weights: [400], category: "devanagari" },
  { family: "Yatra One", weights: [400], category: "devanagari" },
  { family: "Rozha One", weights: [400], category: "devanagari" },
  { family: "Khand", weights: [400, 600, 700], category: "devanagari" },
  { family: "Noto Sans Gujarati", weights: [400, 600, 700, 800], category: "gujarati" },
  { family: "Baloo Bhai 2", weights: [400, 600, 700, 800], category: "gujarati" },
  { family: "Noto Sans Tamil", weights: [400, 600, 700, 800], category: "tamil" },
  { family: "Baloo Thambi 2", weights: [400, 600, 700, 800], category: "tamil" },
  { family: "Noto Sans Bengali", weights: [400, 600, 700, 800], category: "bengali" },
  { family: "Baloo Da 2", weights: [400, 600, 700, 800], category: "bengali" },
];

export const FONT_FAMILIES = FONTS.map((f) => f.family);

export function googleFontsHref(families: string[] = FONT_FAMILIES): string {
  const params = families
    .map((fam) => {
      const def = FONTS.find((f) => f.family === fam);
      const w = def?.weights ?? [400, 700];
      return `family=${encodeURIComponent(fam).replace(/%20/g, "+")}:wght@${w.join(";")}`;
    })
    .join("&");
  return `https://fonts.googleapis.com/css2?${params}&display=swap`;
}

export function usesDevanagari(text: string): boolean {
  return /[ऀ-ॿ]/.test(text);
}
