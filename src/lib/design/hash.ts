import "server-only";
import { createHash } from "node:crypto";

/** Fields that change nothing in the finished picture. */
const UNSEEN = new Set(["id", "name", "locked", "groupId", "templateId", "role", "assetId", "placeholder", "schemaVersion"]);

function plain(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(plain);
  if (!v || typeof v !== "object") return typeof v === "number" ? Math.round(v * 100) / 100 : v;
  return Object.fromEntries(
    Object.entries(v)
      .filter(([k, x]) => !UNSEEN.has(k) && x !== undefined && x !== null)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, x]) => [k, plain(x)]),
  );
}

/** A short code for what a design looks like: the same look gives the same code, any visible change gives another one. */
export const designHash = (data: unknown) => createHash("sha256").update(JSON.stringify(plain(data))).digest("hex");
