import { z } from "zod";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { getFlags, setFlags } from "@/lib/settings";
import { aiConfigured } from "@/lib/ai";
import { razorpayConfigured } from "@/lib/razorpay";
import { providerStatus } from "@/lib/assets/providers";
import { logActivity } from "@/lib/activity";

export const GET = handler(async () => {
  await apiAdmin();
  return ok({ flags: await getFlags(), integrations: { ai: aiConfigured(), payments: razorpayConfigured(), webhook: !!process.env.RAZORPAY_WEBHOOK_SECRET, providers: providerStatus() } });
});

export const PATCH = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const patch = await parseBody(req, z.object({ aiPoster: z.boolean(), aiCaptions: z.boolean(), aiText: z.boolean(), aiBackgroundRemoval: z.boolean(), signupsOpen: z.boolean() }).partial());
  const flags = await setFlags(patch);
  await logActivity(admin.id, "admin.settings.update", undefined, undefined, patch);
  return ok({ flags });
});
