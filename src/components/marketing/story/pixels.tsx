/**
 * 9×9 pixel icons for the landing headline intro. Each row is 9 characters:
 * k ink · b brand violet · w white · p coral · y sun · . empty
 */
const PALETTE: Record<string, string> = { k: "#1F1A33", b: "#7955E9", w: "#FFFFFF", p: "#FF6B4A", y: "#FFD447" };

export const PIXEL_ICONS: { name: string; rows: string[] }[] = [
  { name: "kite", rows: ["....k....", "...kpk...", "..kpypk..", ".kpyyypk.", "..kpypk..", "...kpk...", "....k....", ".....k.p.", "......kp."] },
  { name: "diya", rows: ["....y....", "...yyy...", "...ypy...", "....k....", "kkkkkkkkk", "kpppppppk", ".kpypypk.", "..kpppk..", "...kkk..."] },
  { name: "gift", rows: ["..k...k..", "...kpk...", "kkkkpkkkk", "kbbbpbbbk", "kkkkpkkkk", ".kbbpbbk.", ".kbbpbbk.", ".kbbpbbk.", ".kkkkkkk."] },
  { name: "shop", rows: ["kkkkkkkkk", "kpwpwpwpk", "kpwpwpwpk", ".kkkkkkk.", ".kwwwwwk.", ".kwkbkwk.", ".kwkbkwk.", ".kwkbkwk.", "kkkkkkkkk"] },
  { name: "phone", rows: ["..kkkkk..", "..kbbbk..", "..kbwbk..", "..kbbbk..", "..kbwbk..", "..kbbbk..", "..kkkkk..", "..kkwkk..", "..kkkkk.."] },
  { name: "rangoli", rows: ["....p....", "...pyp...", ".p..p..p.", "pyp.k.pyp", "...kyk...", "pyp.k.pyp", ".p..p..p.", "...pyp...", "....p...."] },
  { name: "heart", rows: [".........", ".kk...kk.", "kppk.kppk", "kpwpkpppk", "kpppppppk", ".kpppppk.", "..kpppk..", "...kpk...", "....k...."] },
];

export function PixelIcon({ rows, className }: { rows: string[]; className?: string }) {
  return (
    <svg viewBox="0 0 9 9" className={className} shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((row, y) =>
        row.split("").map((c, x) => (c === "." ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={PALETTE[c]} />)),
      )}
    </svg>
  );
}

/** A smooth kite with a wavy tail: flies in during the intro and becomes the first pixel icon. */
export function KiteArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 80" className={className} aria-hidden>
      <path d="M32 2 58 30 32 58 6 30z" fill="#FF6B4A" />
      <path d="M32 2 58 30H32z" fill="#FFD447" />
      <path d="M6 30h26v28z" fill="#7955E9" />
      <path d="M32 2v56M6 30h52" stroke="#1F1A33" strokeWidth="2" />
      <path d="M32 58c-6 6 6 9 0 14s5 7 2 8" stroke="#1F1A33" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="m27 65 5-3 1 5zM28 74l5-2 0 5z" fill="#FF6B4A" />
    </svg>
  );
}

/** Small diya sticker for the manifesto line. */
export function DiyaArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 64" className={className} aria-hidden>
      <path d="M40 4c7 9 7 17 0 22-7-5-7-13 0-22z" fill="#FFD447" />
      <path d="M40 11c3 5 3 9 0 12-3-3-3-7 0-12z" fill="#FF9A3D" />
      <path d="M4 30h72c-3 18-18 30-36 30S7 48 4 30z" fill="#FF6B4A" />
      <path d="M4 30h72c-1 5-3 9-6 13H10c-3-4-5-8-6-13z" fill="#FF8A6B" />
      <circle cx="22" cy="44" r="3" fill="#FFD447" /><circle cx="40" cy="48" r="3" fill="#FFD447" /><circle cx="58" cy="44" r="3" fill="#FFD447" />
    </svg>
  );
}

export function SparkleArt({ className, color = "#FFE7B3" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <path d="M10 0c.8 5.6 3.6 8.6 10 10-6.4 1.4-9.2 4.4-10 10-.8-5.6-3.6-8.6-10-10 6.4-1.4 9.2-4.4 10-10z" fill={color} />
    </svg>
  );
}
