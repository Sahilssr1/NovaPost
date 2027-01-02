import { getCurrentUser } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { aiConfigured, AI_MODEL } from "@/lib/ai";
import { getFlags } from "@/lib/settings";
import { aiCreditsUsedThisMonth, getEntitlements } from "@/lib/plans";
import { getCreditConfig } from "@/lib/credits";

export const GET = handler(async () => {
  const user = await getCurrentUser();
  const cfg = aiConfigured();
  const flags = await getFlags();
  let credits = null;
  if (user) {
    const ent = await getEntitlements(user.id);
    credits = { used: await aiCreditsUsedThisMonth(user.id), limit: ent.limits.aiCreditsMonthly };
  }
  return ok({
    model: cfg.text ? AI_MODEL : null,
    features: {
      poster: cfg.text && flags.aiPoster,
      captions: cfg.text && flags.aiCaptions,
      text: cfg.text && flags.aiText,
      backgroundRemoval: cfg.backgroundRemoval && flags.aiBackgroundRemoval,
      resize: true, // geometric, no AI service needed
      enhance: true, // client-side filters
    },
    configured: cfg,
    credits,
    removeBgCost: (await getCreditConfig()).removeBg, // download credits, not AI credits
  });
});
