import { HttpError, handler, ok } from "@/lib/http";
import { searchIcons, ICON_SETS } from "@/lib/icons";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { IconKind } from "@/lib/icon-sets";

const KINDS: IconKind[] = ["icon", "emoji", "sticker"];

/** `?q=diwali` → results of every kind in one answer; `&kind=emoji` → only that list, as `icons`. */
export const GET = handler(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 60);
  const kind = KINDS.find((k) => k === sp.get("kind"));
  if (!q) return ok({ icons: [], results: { icon: [], emoji: [], sticker: [] }, sets: ICON_SETS });
  // open to everyone: enough for many people on one address, not for a script
  if (!rateLimit(`icons:${clientIp(req)}`, 600, 10 * 60 * 1000).ok) throw new HttpError(429, "Too many searches. Please try again in a few minutes.");
  try {
    const results = await searchIcons(q, 120);
    return ok({ results, icons: kind ? results[kind] : [] });
  } catch {
    throw new HttpError(502, "Search is unavailable right now. Check your internet connection and try again.");
  }
});
