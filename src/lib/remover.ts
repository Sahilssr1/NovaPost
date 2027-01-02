import "server-only";
import { HttpError } from "./http";

/** Our own background remover: a separate container (folder `remover/`, see compose.yml) that only this app can reach. */
const base = () => process.env.REMOVER_URL?.replace(/\/+$/, "") || "";

export const removerConfigured = () => !!base();

/** For Admin → Settings: does it answer right now? */
export async function removerUp() {
  if (!base()) return false;
  return fetch(`${base()}/health`, { signal: AbortSignal.timeout(1500), cache: "no-store" }).then((r) => r.ok, () => false);
}

/** Cuts the background out of a photo; gives a WebP. */
export async function removeBackground(image: Buffer): Promise<{ data: Buffer; width?: number; height?: number }> {
  const res = await fetch(`${base()}/remove`, { method: "POST", body: new Uint8Array(image), signal: AbortSignal.timeout(110_000), cache: "no-store" }).catch(() => null);
  if (!res) throw new HttpError(503, "The background remover isn't available right now. Please try again later. No credits were used.", "REMOVER_DOWN");
  if (res.ok) {
    const size = (h: string) => Number(res.headers.get(h)) || undefined;
    return { data: Buffer.from(await res.arrayBuffer()), width: size("x-width"), height: size("x-height") };
  }
  const { error } = (await res.json().catch(() => ({}))) as { error?: string };
  if (error === "busy") throw new HttpError(503, "Many people are removing backgrounds right now. Please try again in a minute. No credits were used.", "REMOVER_BUSY");
  if (error === "nothing found") throw new HttpError(422, "We couldn't find a clear subject in this photo. No credits were used.", "REMOVER_EMPTY");
  if (res.status === 422 || res.status === 413) throw new HttpError(422, "This picture can't be used. Try another JPG, PNG or WebP photo. No credits were used.", "REMOVER_PICTURE");
  throw new HttpError(502, "Removing the background didn't work. Please try again. No credits were used.", "REMOVER_FAILED");
}
