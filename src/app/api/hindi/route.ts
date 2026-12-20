import { z } from "zod";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Hindi typing: turns words typed in English letters ("shubhkamnayein") into Hindi suggestions
 * ("शुभकामनाएं", …) using Google Input Tools. Logged-in users only; answers are cached in memory.
 */
const WORD = /^[a-z']{1,40}$/;
const cache = new Map<string, string[]>();
const MAX_CACHE = 5000;

async function lookup(word: string): Promise<string[]> {
  const hit = cache.get(word);
  if (hit) return hit;
  const url = `https://inputtools.google.com/request?text=${encodeURIComponent(word)}&itc=hi-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!res.ok) throw new Error(`transliteration ${res.status}`);
  const data = (await res.json()) as [string, [string, string[]][]];
  const list = data[0] === "SUCCESS" ? (data[1]?.[0]?.[1] ?? []).filter((s) => typeof s === "string" && s.length <= 80).slice(0, 5) : [];
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
  cache.set(word, list);
  return list;
}

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  if (!rateLimit(`hindi:${user.id}`, 600, 60_000).ok) throw new HttpError(429, "Typing too fast. Wait a moment.");
  const { words } = await parseBody(req, z.object({ words: z.array(z.string().min(1).max(40)).min(1).max(12) }));
  const out: Record<string, string[]> = {};
  await Promise.all(
    [...new Set(words.map((w) => w.toLowerCase()))].filter((w) => WORD.test(w)).map(async (w) => {
      out[w] = await lookup(w).catch(() => []);
    }),
  );
  return ok({ suggestions: out });
});
