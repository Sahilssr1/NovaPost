import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import type { Payout } from "./rules";

/**
 * Payout details are encrypted in the database (AES-256-GCM), and signals are kept as keyed hashes. Both keys come from
 * AUTH_SECRET: when that is ever changed, partners have to enter their payout details again (readPayout gives null).
 */
const root = () => process.env.AUTH_SECRET || "kalavix-dev-secret";
const cipherKey = () => Buffer.from(hkdfSync("sha256", root(), "kalavix", "payout-details-v1", 32));

/** One-way code of a value. `kind` keeps the codes of different things apart. */
export const codeOf = (kind: string, value: string) => createHmac("sha256", root()).update(`referral:${kind}:${value}`).digest("base64url").slice(0, 32);

export function sealPayout(p: Payout): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(p), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function readPayout(sealed: string | null | undefined): Payout | null {
  const [v, iv, tag, body] = (sealed ?? "").split(".");
  if (v !== "v1" || !iv || !tag || !body) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", cipherKey(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8")) as Payout;
  } catch {
    return null;
  }
}

/** Enough to recognise it, too little to use it. */
export const payoutHint = (p: Payout) => (p.method === "UPI" ? `UPI ${p.upiId.slice(0, 2)}•••${p.upiId.slice(p.upiId.indexOf("@"))}` : `Bank •••${p.account.slice(-4)} (${p.ifsc.slice(0, 4)})`);
export const payoutHash = (p: Payout) => codeOf("payout", p.method === "UPI" ? p.upiId.toLowerCase() : `${p.account}@${p.ifsc}`);
