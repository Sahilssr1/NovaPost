import { api } from "@/lib/client";

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });

/** Google Fonts used in the preview, as CSS with the font files inside (an SVG drawn as a picture can't load outside files). */
async function embeddedFonts(svg: string): Promise<string> {
  const dom = new DOMParser().parseFromString(svg, "image/svg+xml");
  const used = new Map<string, { weights: Set<string>; chars: Set<string> }>();
  dom.querySelectorAll("text").forEach((el) => {
    const family = el.getAttribute("font-family")?.split(",")[0].replace(/['"]/g, "").trim();
    if (!family) return;
    const f = used.get(family) ?? { weights: new Set<string>(), chars: new Set<string>() };
    f.weights.add(el.getAttribute("font-weight") || "400");
    for (const ch of el.textContent ?? "") f.chars.add(ch);
    used.set(family, f);
  });
  const css = await Promise.all(
    [...used].map(async ([family, f]) => {
      const base = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}`;
      const text = `&text=${encodeURIComponent([...f.chars].join(""))}`;
      const weights = [...f.weights].sort((a, b) => +a - +b).join(";");
      try {
        let r = await fetch(`${base}:wght@${weights}${text}`);
        if (!r.ok) r = await fetch(base + text); // the font has no such weight
        if (!r.ok) return "";
        let sheet = await r.text();
        for (const url of new Set([...sheet.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))) {
          sheet = sheet.split(url).join(await toDataUrl(await (await fetch(url)).blob()));
        }
        return sheet;
      } catch {
        return ""; // not a Google font, or offline: the picture is still useful
      }
    }),
  );
  return css.join("\n");
}

/**
 * Draws the server preview with its pictures and fonts put inside.
 * Throws when a picture of the design can't be loaded, so nobody sees or saves a half-empty one.
 */
export async function drawThumbnail(id: string): Promise<string> {
  const res = await fetch(`/api/templates/${id}/preview?w=720`, { cache: "no-store" });
  if (!res.ok) throw new Error("The preview couldn't be loaded.");
  let svg = await res.text();
  const fonts = await embeddedFonts(svg);
  for (const u of new Set([...svg.matchAll(/href="((?:https?:\/)?\/[^"]+)"/g)].map((m) => m[1]))) {
    const r = await fetch(u.replace(/&amp;/g, "&")).catch(() => null);
    const blob = r?.ok ? await r.blob() : null;
    if (!blob?.type.startsWith("image/")) throw new Error("A picture in this design is missing. Import the file again.");
    svg = svg.split(`"${u}"`).join(`"${await toDataUrl(blob)}"`);
  }
  if (fonts) svg = svg.replace(/(<svg[^>]*>)/, (m) => `${m}<style>${fonts.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</style>`);
  const src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error("The preview couldn't be drawn.")); img.src = src; });
    await img.decode().catch(() => undefined);
    const c = document.createElement("canvas");
    c.width = img.naturalWidth || 720;
    c.height = img.naturalHeight || 720;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    // embedded fonts can be ready one moment after the first draw
    if (fonts) {
      await new Promise((r) => setTimeout(r, 120));
      ctx.drawImage(img, 0, 0, c.width, c.height);
    }
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(src);
  }
}

export const saveThumbnail = (id: string, dataUrl: string) => api(`/api/admin/templates/${id}/thumbnail`, { method: "POST", json: { dataUrl } });

/** Draws the template and saves it as its thumbnail. Opening the template in the editor later replaces it with an exact one. */
export async function makeThumbnail(id: string): Promise<string> {
  const dataUrl = await drawThumbnail(id);
  await saveThumbnail(id, dataUrl);
  return dataUrl;
}
