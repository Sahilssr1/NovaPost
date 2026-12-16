import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { LAYOUTS, PALETTES } from "./design/generator";
import { MOTIF_KEYS } from "./design/motifs";
import { HttpError } from "./http";

/**
 * AI design module. Every feature is real or disabled — nothing is faked.
 *  - Text features (poster copy, captions, rewrites) use Claude via the
 *    Anthropic SDK with structured JSON outputs. Enabled when ANTHROPIC_API_KEY is set.
 *  - Background removal uses remove.bg. Enabled when REMOVE_BG_API_KEY is set.
 * Admins can additionally switch features off in Admin → Settings.
 */

export const AI_MODEL = process.env.AI_MODEL || "claude-opus-5-5";

export function aiConfigured() {
  return {
    text: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
    backgroundRemoval: !!process.env.REMOVE_BG_API_KEY,
  };
}

let client: Anthropic | null = null;
function anthropic() {
  if (!aiConfigured().text) throw new HttpError(503, "AI isn't configured on this server. Add ANTHROPIC_API_KEY to .env to enable it.", "AI_DISABLED");
  client ??= new Anthropic();
  return client;
}

const SYSTEM = `You are the creative copywriter and art director for Kalavix, an Indian design platform used by shop owners, local businesses and creators.
Write short, punchy, culturally appropriate marketing copy for India. Respect every religion and festival; never mock or stereotype.
Use Indian conventions (₹, lakh/crore, Indian English). When asked for Hindi, write natural Devanagari Hindi, not transliteration.
Never invent specific facts about the user's business (prices, addresses, phone numbers, awards) beyond what they provide; use generic wording instead.`;

async function structured<T extends z.ZodType>(schema: T, user: string, effort: "low" | "medium" = "low", maxTokens = 4000): Promise<z.infer<T>> {
  try {
    const res = await anthropic().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: maxTokens,
      system: SYSTEM,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort, format: betaZodOutputFormat(schema) },
      messages: [{ role: "user", content: user }],
    });
    if (res.stop_reason === "refusal") throw new HttpError(422, "The AI declined this request. Try rephrasing your prompt.");
    if (res.stop_reason === "max_tokens") throw new HttpError(502, "The AI response was cut short. Please try again.");
    if (!res.parsed_output) throw new HttpError(502, "The AI returned an unexpected response. Please try again.");
    return res.parsed_output as z.infer<T>;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError(503, "The AI API key is invalid. Check ANTHROPIC_API_KEY.", "AI_AUTH");
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, "The AI service is busy. Please try again in a minute.");
    if (e instanceof Anthropic.APIError) throw new HttpError(502, `AI service error (${e.status}). Please try again.`);
    throw e;
  }
}

// ── Poster generation ──────────────────────────────────────────────────────
const PALETTE_KEYS = Object.keys(PALETTES) as [string, ...string[]];
const posterSchema = z.object({
  variations: z
    .array(
      z.object({
        layout: z.enum(LAYOUTS as [string, ...string[]]),
        palette: z.enum(PALETTE_KEYS),
        motif: z.enum(MOTIF_KEYS as [string, ...string[]]).nullable(),
        icon: z.string().nullable().describe("Optional Phosphor icon id like 'ph:storefront-fill' when no motif fits"),
        kicker: z.string().describe("2-5 word eyebrow line"),
        headline: z.string().describe("Main headline, max 6 words"),
        sub: z.string().describe("Supporting line, max 12 words"),
        cta: z.string().nullable().describe("Button text, max 3 words, or null"),
        badge: z.string().nullable().describe("Short offer badge like '20% OFF', or null if no offer was given"),
        body: z.string().nullable().describe("Optional 2-4 bullet lines separated by \\n for card layouts"),
      }),
    )
    .min(1)
    .max(4),
});
export type PosterVariation = z.infer<typeof posterSchema>["variations"][number];

export async function generatePosterIdeas(input: { prompt: string; lang: "en" | "hi"; count: number; businessName?: string; kind?: "festival" | "business" | "general" }) {
  const palettes = Object.entries(PALETTES).map(([k, p]) => `${k} (${p.name})`).join(", ");
  const text = `Create ${input.count} distinct poster variations for this request:
"""${input.prompt}"""
${input.businessName ? `Business name: ${input.businessName}\n` : ""}Type: ${input.kind ?? "general"}. Language for all copy: ${input.lang === "hi" ? "Hindi (Devanagari)" : "English"}.

Layouts: spotlight (glow + motif, big centred title), split (colour panel + photo), frame (elegant border, festive), bold (huge type, diagonal stripe, offer burst), arch (arched product photo), card (icon card with bullet details), sunburst (rays + sparkles, festive), ticket (event/offer ticket).
Palettes: ${palettes}.
Motifs: ${MOTIF_KEYS.join(", ")} (or null).
Vary the layout and palette across variations. Pick festival-appropriate palettes/motifs for festivals.`;
  const out = await structured(posterSchema, text, "medium", 6000);
  return out.variations.slice(0, input.count);
}

// ── Captions ───────────────────────────────────────────────────────────────
const captionSchema = z.object({
  captions: z.array(z.object({ text: z.string(), hashtags: z.array(z.string()) })).min(1).max(5),
});

export async function generateCaptions(input: { context: string; platform: string; tone: string; lang: "en" | "hi" }) {
  const out = await structured(
    captionSchema,
    `Write 3 social media captions for ${input.platform}. Tone: ${input.tone}. Language: ${input.lang === "hi" ? "Hindi (Devanagari)" : "English"}.
Post content: """${input.context}"""
Each caption: 1-3 short sentences, at most 2 emoji, plus 4-8 relevant hashtags (without spaces, include the # sign).`,
  );
  return out.captions;
}

// ── Text rewriting ─────────────────────────────────────────────────────────
const textSchema = z.object({ suggestions: z.array(z.string()).min(1).max(6) });

export async function suggestText(input: { text: string; goal: "shorter" | "punchier" | "formal" | "festive" | "hindi" | "english" | "headline" }) {
  const goals: Record<string, string> = {
    shorter: "Make it shorter while keeping the meaning.",
    punchier: "Make it punchier and more attention-grabbing.",
    formal: "Make it more professional and formal.",
    festive: "Make it warm and festive.",
    hindi: "Translate it into natural Hindi (Devanagari).",
    english: "Translate it into natural Indian English.",
    headline: "Turn it into a strong poster headline (max 6 words).",
  };
  const out = await structured(textSchema, `Rewrite this poster text. ${goals[input.goal]} Give 4 options of similar length suitable for a poster.\nText: """${input.text}"""`);
  return out.suggestions;
}

// ── Template translation (variant engine) ──────────────────────────────────
const LANG_NAMES: Record<string, string> = {
  en: "Indian English",
  hi: "Hindi (Devanagari script)",
  mr: "Marathi (Devanagari script)",
  gu: "Gujarati (Gujarati script)",
  ta: "Tamil (Tamil script)",
  bn: "Bengali (Bengali script)",
};

/** Translates a design's texts for a language variant. Returns { original: translated }. */
export async function translatePosterTexts(texts: string[], lang: string): Promise<Record<string, string>> {
  if (!texts.length) return {};
  const target = LANG_NAMES[lang];
  if (!target) throw new HttpError(400, "Unsupported language");
  const schema = z.object({ translations: z.array(z.string()).describe("One translation per input line, same order and count") });
  const out = await structured(
    schema,
    `Translate these poster/template texts into ${target}. They are short lines on a design template (headlines, dates, offers, placeholders).
Rules: write natural, idiomatic ${target} as an Indian designer would (not word-for-word), in that script (no transliteration); keep each line about as short as the original;
keep numbers, ₹ amounts, %, dates' digits and emoji; keep brand names; placeholders like "Your Business Name" become the natural equivalent placeholder.
Return exactly ${texts.length} translations in the same order.

${texts.map((t, i) => `${i + 1}. ${JSON.stringify(t)}`).join("\n")}`,
    "low",
    4000,
  );
  if (out.translations.length !== texts.length) throw new HttpError(502, "The AI returned a different number of lines. Please try again.");
  return Object.fromEntries(texts.map((t, i) => [t, out.translations[i].trim() || t]));
}

// ── Background removal (remove.bg) ─────────────────────────────────────────
export async function removeBackground(image: Buffer): Promise<Buffer> {
  if (!aiConfigured().backgroundRemoval) throw new HttpError(503, "Background removal isn't configured. Add REMOVE_BG_API_KEY to .env to enable it.", "AI_DISABLED");
  const form = new FormData();
  form.append("image_file", new Blob([new Uint8Array(image)]), "image");
  form.append("size", "auto");
  const res = await fetch("https://api.remove.bg/v1.0/removebg", { method: "POST", headers: { "X-Api-Key": process.env.REMOVE_BG_API_KEY! }, body: form, signal: AbortSignal.timeout(60000) });
  if (res.status === 402) throw new HttpError(402, "The remove.bg account is out of credits.");
  if (!res.ok) throw new HttpError(502, `Background removal failed (${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}
