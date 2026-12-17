import { handler, ok } from "@/lib/http";
import { getFacets } from "@/lib/templates";

/** Category / industry / festival / language / format lists for template browsing (editor + library). */
export const GET = handler(async () => ok(await getFacets()));
