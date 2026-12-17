/**
 * Which landing page signed-out visitors see.
 * "story" (default): the scroll-story landing (2026-12-17).
 * "classic": the earlier violet hero. Switch back by putting LANDING_DESIGN=classic in .env and restarting;
 * preview either one any time with /?design=classic or /?design=story.
 */
export type LandingDesign = "story" | "classic";

export function landingDesign(override?: string | null): LandingDesign {
  const v = (override || process.env.LANDING_DESIGN || "").trim().toLowerCase();
  return v === "classic" ? "classic" : "story";
}

