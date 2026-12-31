import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { handler, ok, parseBody } from "@/lib/http";
import { indiaDay } from "@/lib/india-time";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getReferralConfig } from "@/lib/referral/config";
import { usableCode } from "@/lib/referral/engine";
import { cleanChannel, cleanCode } from "@/lib/referral/rules";
import { codeOf } from "@/lib/referral/secret";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|monitor|curl|wget|python/i;

/** Someone opened an invite link. One visitor counts once per link and day; the visitor code changes every day. */
export const POST = handler(async (req: Request) => {
  const b = await parseBody(req, z.object({ code: z.string().max(40), via: z.string().max(20).nullish() }));
  const code = cleanCode(b.code), agent = req.headers.get("user-agent") ?? "", ip = clientIp(req);
  // always the same answer, so nobody can use this to find out which codes exist
  if (!code || !agent || BOT.test(agent) || !rateLimit(`click:${ip}`, 300, 3600_000).ok) return ok({ ok: true });
  const c = await usableCode(code, await getReferralConfig());
  if (!c || (await getCurrentUser())?.id === c.userId) return ok({ ok: true });
  const day = indiaDay(), visitor = codeOf("visit", `${day}|${ip}|${agent}`);
  await prisma.referralClick.upsert({ where: { codeId_day_visitor: { codeId: c.id, day, visitor } }, create: { codeId: c.id, day, visitor, channel: cleanChannel(b.via) }, update: {} });
  return ok({ ok: true });
});
