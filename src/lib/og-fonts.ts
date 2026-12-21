import "server-only";

/**
 * Poppins Bold (the logo font, OFL licence) for generated pictures. Fetched once from Google Fonts
 * and kept in memory. If it can't be fetched, the picture falls back to the built-in font.
 */
let cached: Promise<ArrayBuffer | null> | null = null;

export function poppinsBold(): Promise<ArrayBuffer | null> {
  cached ??= (async () => {
    try {
      // a plain user agent makes Google send a TTF file (the image renderer can't read WOFF2)
      const css = await fetch("https://fonts.googleapis.com/css2?family=Poppins:wght@700", { headers: { "User-Agent": "Mozilla/4.0" } }).then((r) => r.text());
      const url = css.match(/src:\s*url\(([^)]+)\)/)?.[1];
      if (!url) return null;
      const res = await fetch(url);
      return res.ok ? await res.arrayBuffer() : null;
    } catch {
      return null;
    }
  })().then((f) => {
    if (!f) cached = null; // try again next time
    return f;
  });
  return cached;
}
