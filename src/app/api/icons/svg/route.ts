import { getIconSvg } from "@/lib/icons";

const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;

/** Same-origin icon proxy so canvas exports are never tainted by cross-origin images. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const name = url.searchParams.get("name") ?? "";
  const color = url.searchParams.get("color") ?? "#000000";
  const svg = await getIconSvg(name);
  if (!svg) return new Response("Icon not found", { status: 404 });
  const safeColor = COLOR_RE.test(color) ? color : "#000000";
  const sized = svg.replace(/currentColor/g, safeColor).replace(/\swidth="[^"]*"/, ' width="256"').replace(/\sheight="[^"]*"/, ' height="256"');
  return new Response(sized, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=604800, immutable", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
