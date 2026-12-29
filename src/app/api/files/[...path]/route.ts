import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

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

type Ctx = { params: Promise<{ path: string[] }> };

/** Every picture under /uploads is sent from here, never by the static file server (see next.config rewrites). */
async function serve(req: Request, { params }: Ctx, withBody: boolean) {
  const parts = (await params).path ?? [];
  const full = path.join(ROOT, ...parts);
  const type = TYPES[path.extname(full).toLowerCase()];
  if (!full.startsWith(ROOT + path.sep) || !type) return new Response("Not found", { status: 404 });
  const info = await stat(full).catch(() => null);
  if (!info?.isFile()) return new Response("Not found", { status: 404 });
  const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Cache-Control": "public, max-age=2592000",
    ETag: etag,
    "Last-Modified": info.mtime.toUTCString(),
    "X-Content-Type-Options": "nosniff",
  };
  // Uploaded SVGs must never run scripts when opened directly (next.config sends the same for /uploads).
  headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox";
  if (req.headers.get("if-none-match")?.replace(/W\//g, "").split(/,\s*/).includes(etag)) return new Response(null, { status: 304, headers });
  headers["Content-Length"] = String(info.size);
  return new Response(withBody ? (Readable.toWeb(createReadStream(full)) as ReadableStream) : null, { headers });
}

export const GET = (req: Request, ctx: Ctx) => serve(req, ctx, true);
export const HEAD = (req: Request, ctx: Ctx) => serve(req, ctx, false);
