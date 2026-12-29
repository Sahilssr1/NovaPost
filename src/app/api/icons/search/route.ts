import { HttpError, handler, ok } from "@/lib/http";
import { searchIcons, ICON_SETS } from "@/lib/icons";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { IconKind } from "@/lib/icon-sets";

const KINDS: IconKind[] = ["icon", "emoji", "sticker"];

export const GET = handler(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 60);
  const kind = KINDS.find((k) => k === sp.get("kind"));
  if (!q) return ok({ icons: [], sets: ICON_SETS });
  // open to everyone and passed on to another service: enough for many people on one address, not for a script
  if (!rateLimit(`icons:${clientIp(req)}`, 600, 10 * 60 * 1000).ok) throw new HttpError(429, "Too many searches. Please try again in a few minutes.");
  try {
    return ok({ icons: await searchIcons(q, 48, kind), sets: ICON_SETS });
  } catch {
    throw new HttpError(502, "Icon search is unavailable right now (are you offline?).");
  }
});
