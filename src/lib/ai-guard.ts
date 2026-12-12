import "server-only";
import { HttpError } from "./http";
import { aiCreditsUsedThisMonth, getEntitlements } from "./plans";
import { getFlags, type FeatureFlags } from "./settings";
import { logActivity } from "./activity";
import { rateLimit } from "./rate-limit";

/** Checks admin flag + plan credits; returns a function that records usage after success. */
export async function guardAi(userId: string, flag: keyof FeatureFlags, action: string) {
  const flags = await getFlags();
  if (!flags[flag]) throw new HttpError(403, "This AI feature has been turned off by the administrator.", "AI_FLAG_OFF");
  if (!rateLimit(`ai:${userId}`, 30, 60 * 60 * 1000).ok) throw new HttpError(429, "Too many AI requests. Please wait a little.");
  const ent = await getEntitlements(userId);
  const used = await aiCreditsUsedThisMonth(userId);
  if (used >= ent.limits.aiCreditsMonthly)
    throw new HttpError(402, `You've used all ${ent.limits.aiCreditsMonthly} AI credits on the ${ent.planName} plan this month.`, "AI_CREDITS");
  return (meta?: Record<string, unknown>) => logActivity(userId, `ai.${action}`, undefined, undefined, meta);
}
