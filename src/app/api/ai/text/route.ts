import { z } from "zod";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { suggestText } from "@/lib/ai";
import { guardAi } from "@/lib/ai-guard";

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const input = await parseBody(req, z.object({ text: z.string().trim().min(1).max(1000), goal: z.enum(["shorter", "punchier", "formal", "festive", "hindi", "english", "headline"]) }));
  const record = await guardAi(user.id, "aiText", "text");
  const suggestions = await suggestText(input);
  await record({ goal: input.goal });
  return ok({ suggestions });
});
