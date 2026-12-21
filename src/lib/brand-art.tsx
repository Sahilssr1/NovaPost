/** The Kalavix "K" mark as an <img> source for generated images (link previews, app icons). */
export const MARK_SVG = (bg = "#7955E9") =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="${bg}"/><g transform="translate(13.5 9.5) scale(0.0915)"><g transform="translate(-240 -165)"><rect x="245" y="227" width="108" height="349" rx="8" fill="#fff"/><path d="M353 325 L507 172 Q511 168 515 172 L583 240 Q587 244 583 248 L431 402 L588.5 558.5 L511.5 635.5 L353 478 Z" fill="#fff"/><circle cx="550" cy="597" r="55" fill="#FF6B4A"/></g></g></svg>`,
  )}`;

/** A square app icon: the mark filling the square (no rounded corners: phones round it themselves). */
export function AppIconArt({ size }: { size: number }) {
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: "#7955E9" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={MARK_SVG("#7955E9")} width={size * 0.82} height={size * 0.82} alt="" />
    </div>
  );
}
