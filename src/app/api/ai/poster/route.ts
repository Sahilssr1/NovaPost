import { z } from "zod";
import { apiUser, handler, ok, parseBody } from "@/lib/http";
import { generatePosterIdeas } from "@/lib/ai";
import { guardAi } from "@/lib/ai-guard";
import { generateDesign, PALETTES, type LayoutKey } from "@/lib/design/generator";
import { FORMAT_MAP } from "@/lib/design/formats";
import type { MotifKey } from "@/lib/design/motifs";

const body = z.object({
  prompt: z.string().trim().min(5, "Describe your poster in a few words").max(600),
  format: z.string().default("instagram-post"),
  lang: z.enum(["en", "hi"]).default("en"),
  count: z.number().int().min(1).max(4).default(3),
  kind: z.enum(["festival", "business", "general"]).default("general"),
  businessName: z.string().max(80).optional(),
});

export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const input = await parseBody(req, body);
  const record = await guardAi(user.id, "aiPoster", "poster");
  const fmt = FORMAT_MAP[input.format] ?? FORMAT_MAP["instagram-post"];
  const ideas = await generatePosterIdeas(input);
  const designs = ideas.map((v) => ({
    title: v.headline.slice(0, 80),
    format: fmt.key,
    data: generateDesign({
      width: fmt.width,
      height: fmt.height,
      layout: v.layout as LayoutKey,
      palette: PALETTES[v.palette] ?? PALETTES.indigoCoral,
      animated: !!fmt.video,
      content: {
        kicker: v.kicker, headline: v.headline, sub: v.sub, cta: v.cta ?? undefined, badge: v.badge ?? undefined, body: v.body ?? undefined,
        motif: (v.motif as MotifKey | null) ?? undefined, icon: v.icon && /^ph:[a-z0-9-]+$/.test(v.icon) ? v.icon : undefined, hindi: input.lang === "hi",
      },
    }),
  }));
  await record({ count: designs.length });
  return ok({ designs });
});
