import { readFile, stat } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

const ROOT = path.join(process.cwd(), "public", "uploads");
const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

/** Serves user uploads written after the production build (see next.config rewrites). */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path ?? [];
  const full = path.join(ROOT, ...parts);
  const type = TYPES[path.extname(full).toLowerCase()];
  if (!full.startsWith(ROOT + path.sep) || !type) return new Response("Not found", { status: 404 });
  const info = await stat(full).catch(() => null);
  if (!info?.isFile()) return new Response("Not found", { status: 404 });
  const body = await readFile(full);
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Length": String(body.length),
    "Cache-Control": "public, max-age=2592000",
    "X-Content-Type-Options": "nosniff",
  };
  // Uploaded SVGs must never run scripts when opened directly.
  if (type === "image/svg+xml") headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  return new Response(new Uint8Array(body), { headers });
}
