import { z } from "zod";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { generateCaptions } from "@/lib/ai";
import { guardAi } from "@/lib/ai-guard";

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const input = await parseBody(req, z.object({
    context: z.string().trim().min(3).max(1500),
    platform: z.enum(["Instagram", "Facebook", "WhatsApp", "LinkedIn", "X"]).default("Instagram"),
    tone: z.enum(["friendly", "professional", "festive", "fun", "urgent"]).default("friendly"),
    lang: z.enum(["en", "hi"]).default("en"),
  }));
  const record = await guardAi(user.id, "aiCaptions", "captions");
  const captions = await generateCaptions(input);
  await record();
  return ok({ captions });
});
