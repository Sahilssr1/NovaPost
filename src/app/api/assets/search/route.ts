import { HttpError, apiUser, handler, ok } from "@/lib/http";
import { PROVIDERS, providerStatus } from "@/lib/assets/providers";
import { rateLimit } from "@/lib/rate-limit";

export const GET = handler(async (req: Request) => {
  const user = await apiUser();
  const sp = new URL(req.url).searchParams;
  const providerId = sp.get("provider") ?? "openverse";
  const q = (sp.get("q") ?? "").trim().slice(0, 80);
  const t = sp.get("type");
  const imageType = t === "illustration" || t === "vector" ? t : undefined;
  const page = Math.min(50, Math.max(1, Number(sp.get("page")) || 1));
  if (!q) return ok({ results: [], hasMore: false, providers: providerStatus() });
  const p = PROVIDERS[providerId];
  if (!p) throw new HttpError(404, "Unknown provider");
  if (!p.enabled()) throw new HttpError(503, `${p.name} isn't configured. Add ${p.needsKey} to .env to enable it.`, "PROVIDER_DISABLED");
  if (!rateLimit(`asset-search:${user.id}`, 120, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many searches. Please slow down.");
  try {
    const r = await p.search(q, page, { imageType });
    return ok({ ...r, providers: providerStatus() });
  } catch (e) {
    const msg = (e as Error).message;
    // network trouble gets a hint; a clear message from the photo site is shown as it is
    const net = /fetch failed|abort|timeout|ENOTFOUND|ECONN/i.test(msg);
    throw new HttpError(502, net ? `${p.name} couldn't be reached. Check your internet connection and try again.` : `${p.name} search failed: ${msg}.`);
  }
});
