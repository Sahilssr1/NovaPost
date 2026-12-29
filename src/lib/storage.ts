import "server-only";
import { copyFile, mkdir, stat, statfs, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { HttpError } from "./http-error";
import { cleanSvg } from "./svg-clean";

/** New pictures are refused when less than this is free: a full disk would stop the database and everything else on the server. */
const KEEP_FREE_BYTES = 1024 ** 3;

async function assertDiskSpace(dir: string) {
  const d = await statfs(dir).catch(() => null);
  if (!d || d.bavail * d.bsize > KEEP_FREE_BYTES) return;
  console.error(`[storage] the server's disk is almost full: ${Math.round((d.bavail * d.bsize) / 1024 ** 2)} MB left`);
  throw new HttpError(507, "We can't store new pictures right now. Please try again later.");
}

/**
 * Object storage adapter. Local disk (public/uploads) for development;
 * implement the same interface with S3/R2/GCS for production.
 */
export interface StorageAdapter {
  put(key: string, data: Buffer, contentType: string): Promise<{ key: string; url: string }>;
  remove(key: string): Promise<void>;
  /** True when the file is there and not empty. */
  exists(key: string): Promise<boolean>;
  /** Makes a second copy of a file; returns its address. */
  copy(from: string, to: string): Promise<string>;
}

class LocalStorage implements StorageAdapter {
  private root = path.join(process.cwd(), "public", "uploads");
  async put(key: string, data: Buffer) {
    const safe = key.replace(/\.\.+/g, "").replace(/^\/+/, "");
    const full = path.join(this.root, safe);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Invalid storage key");
    await mkdir(path.dirname(full), { recursive: true });
    await assertDiskSpace(path.dirname(full));
    await writeFile(full, data);
    return { key: safe, url: `/uploads/${safe}` };
  }
  async exists(key: string) {
    const full = path.join(this.root, key);
    if (!full.startsWith(this.root)) return false;
    const info = await stat(full).catch(() => null);
    return !!info?.isFile() && info.size > 0;
  }
  async copy(from: string, to: string) {
    const a = path.join(this.root, from), b = path.join(this.root, to);
    if (!a.startsWith(this.root) || !b.startsWith(this.root)) throw new Error("Invalid storage key");
    await mkdir(path.dirname(b), { recursive: true });
    await copyFile(a, b);
    return `/uploads/${to}`;
  }
  async remove(key: string) {
    const full = path.join(this.root, key);
    if (!full.startsWith(this.root)) return;
    await unlink(full).catch(() => undefined);
  }
}

export const storage: StorageAdapter = new LocalStorage();

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

export function newKey(prefix: string, ext: string) {
  const d = new Date();
  return `${prefix}/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${randomBytes(12).toString("hex")}.${ext}`;
}

/** Magic-byte sniffing so a renamed file can't masquerade as an image. */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buf.toString("ascii", 0, 3) === "GIF") return "image/gif";
  const head = buf.toString("utf8", 0, Math.min(buf.length, 512)).trimStart();
  if (head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "image/svg+xml";
  return null;
}

/** The safe version of an uploaded SVG (see svg-clean.ts). A file that isn't a proper drawing is refused. */
export function sanitizeSvg(svg: string): string {
  const clean = cleanSvg(svg);
  if (!clean) throw new HttpError(422, "This SVG file can't be read. Save it again from your design app, or upload it as PNG.");
  return clean;
}

/** Reads width/height from PNG/JPEG/GIF/WebP headers (no native deps). */
export function imageSize(buf: Buffer, mime: string): { width: number; height: number } | null {
  try {
    if (mime === "image/png") return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (mime === "image/gif") return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    if (mime === "image/webp") {
      const fmt = buf.toString("ascii", 12, 16);
      if (fmt === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      if (fmt === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (fmt === "VP8L") { const b = buf.readUInt32LE(21); return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 }; }
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) return null;
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
  } catch {
    return null;
  }
  return null;
}
