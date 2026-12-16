import { prisma } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { designToSvg, iconNamesIn } from "@/lib/design/svg";
import { getIcons } from "@/lib/icons";
import { resizeDoc } from "@/lib/design/resize";
import { getFormat } from "@/lib/design/formats";
import type { DesignDoc } from "@/lib/design/types";
import { isColourway, recolorDoc, relayoutDoc } from "@/lib/design/variants";

// Rendered previews, keyed by id + version + width (templates change rarely).
const cache = new Map<string, string>();
const MAX = 1500;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await prisma.template.findUnique({ where: { id }, select: { design: true, status: true, updatedAt: true, createdById: true } });
  if (!t) return new Response("Not found", { status: 404 });
  const live = t.status === "PUBLISHED";
  if (!live) {
    // unpublished: staff, or the creator who submitted it
    const me = await getCurrentUser();
    if (!isStaff(me) && !(me && t.createdById === me.id)) return new Response("Not found", { status: 404 });
  }
  const etag = `"${t.updatedAt.getTime()}"`;
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304 });
  const url = new URL(req.url);
  const w = Math.min(800, Math.max(120, Number(url.searchParams.get("w")) || 480));
  // ?format=<key> shows the design re-laid out for another size (Magic resize)
  const format = getFormat(url.searchParams.get("format"));
  // ?colour=<colourway> shows it recoloured (variant engine previews)
  const colour = url.searchParams.get("colour") ?? "";
  // ?layout=variant uses the variant engine's resize (keeps the composition) instead of Magic resize
  const variantLayout = url.searchParams.get("layout") === "variant";
  const key = `${id}:${t.updatedAt.getTime()}:${w}:${format?.key ?? ""}:${isColourway(colour) ? colour : ""}:${variantLayout ? "v" : ""}`;
  let svg = cache.get(key);
  if (!svg) {
    let doc = t.design as unknown as DesignDoc;
    if (isColourway(colour)) doc = recolorDoc(doc, colour);
    if (format && (format.width !== doc.width || format.height !== doc.height)) doc = variantLayout ? relayoutDoc(doc, format.width, format.height) : resizeDoc(doc, format.width, format.height);
    svg = designToSvg(doc, { icons: await getIcons(iconNamesIn(doc)), maxWidth: w });
    if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, svg);
  }
  // the URL carries ?v=<updatedAt>, so a versioned request can be cached for good
  const cacheControl = !live ? "private, no-store" : url.searchParams.get("v") ? "public, max-age=31536000, immutable" : "public, max-age=300, stale-while-revalidate=86400";
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": cacheControl, ETag: etag, "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'" },
  });
}
