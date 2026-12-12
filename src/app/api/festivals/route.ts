import { handler, ok } from "@/lib/http";
import { upcomingFestivals } from "@/lib/templates";

export const GET = handler(async (req: Request) => {
  const limit = Math.min(60, Number(new URL(req.url).searchParams.get("limit") ?? 12) || 12);
  return ok({ festivals: await upcomingFestivals(limit) });
});
