import { HttpError, handler, ok } from "@/lib/http";
import { searchIcons, ICON_SETS } from "@/lib/icons";

export const GET = handler(async (req: Request) => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (!q) return ok({ icons: [], sets: ICON_SETS });
  try {
    return ok({ icons: await searchIcons(q), sets: ICON_SETS });
  } catch {
    throw new HttpError(502, "Icon search is unavailable right now (are you offline?).");
  }
});
