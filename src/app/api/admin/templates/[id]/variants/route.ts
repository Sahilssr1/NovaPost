import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiStaff, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { slugify } from "@/lib/validation";
import { aiConfigured, translatePosterTexts } from "@/lib/ai";
import { FORMATS, getFormat } from "@/lib/design/formats";
import { designDocSchema, type DesignDoc } from "@/lib/design/types";
import {
  COLOURWAYS, COLOURWAY_MAP, buildVariant, dominantHue, isColourway, isVariantLang, langName, translatableTexts, usefulColourways,
  variantKey, variantSpecs, VARIANT_LANGUAGES, type ColourwayKey,
} from "@/lib/design/variants";

/** Most variants one click can make (keeps a run under a minute and the library tidy). */
const MAX_PER_RUN = 150;

type Ctx = { params: Promise<{ id: string }> };

async function loadMaster(id: string) {
  const t = await prisma.template.findUnique({
    where: { id },
    include: { tags: { include: { tag: true } }, _count: { select: { variants: true } } },
  });
  if (!t) throw new HttpError(404, "Template not found");
  if (t.variantOfId) throw new HttpError(409, "This template is itself a variant. Open its master template to make more variants.");
  const doc = designDocSchema.safeParse(t.design);
  if (!doc.success) throw new HttpError(400, "This template's design can't be read. Open it in the editor and save it first.");
  return { t, doc: doc.data };
}

const formatsFor = (kind: string) => FORMATS.filter((f) => !!f.video === (kind === "VIDEO"));

/** What the Variants screen needs: the master, the options that make sense for it, and the variants made so far. */
export const GET = handler(async (_req: Request, { params }: Ctx) => {
  await apiStaff();
  const { id } = await params;
  const { t, doc } = await loadMaster(id);
  const variants = await prisma.template.findMany({
    where: { variantOfId: t.id },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: { id: true, title: true, status: true, format: true, languageCode: true, variantKey: true, width: true, height: true, updatedAt: true, thumbnailUrl: true },
  });
  const hue = dominantHue(doc);
  const useful = new Set(usefulColourways(doc).map((c) => c.key));
  return ok({
    master: { id: t.id, title: t.title, format: t.format, kind: t.kind, width: t.width, height: t.height, languageCode: t.languageCode, status: t.status, tier: t.tier, updatedAt: t.updatedAt },
    colourways: COLOURWAYS.map((c) => ({ ...c, useful: useful.has(c.key) })),
    recolourable: hue !== null,
    formats: formatsFor(t.kind).map((f) => ({ key: f.key, name: f.name, width: f.width, height: f.height })),
    languages: VARIANT_LANGUAGES.map((l) => ({ code: l.code, name: l.name })),
    texts: translatableTexts(doc).length,
    ai: aiConfigured().text,
    variants,
    max: MAX_PER_RUN,
  });
});

const createSchema = z.object({
  colours: z.array(z.string()).max(COLOURWAYS.length + 1).default([]), // "original" or colourway keys
  formats: z.array(z.string().max(40)).max(FORMATS.length).default([]),
  languages: z.array(z.string().max(8)).max(VARIANT_LANGUAGES.length).default([]),
  publish: z.boolean().default(false),
});

/** Makes the chosen variants. Combinations that already exist are skipped, so running it twice is safe. */
export const POST = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiStaff();
  const { id } = await params;
  const body = await parseBody(req, createSchema);
  const { t, doc } = await loadMaster(id);

  const colours = body.colours.map((c) => (c === "original" ? null : c)).filter((c): c is ColourwayKey | null => c === null || isColourway(c));
  const allowed = new Set(formatsFor(t.kind).map((f) => f.key));
  const formats = body.formats.filter((f) => allowed.has(f));
  const langs = body.languages.filter(isVariantLang);
  if (colours.some((c) => c !== null) && dominantHue(doc) === null) throw new HttpError(400, "This design is only black, white and grey, so it can't be made in other colours.");

  const wanted = variantSpecs({ format: t.format, lang: t.languageCode }, colours, formats, langs);
  if (!wanted.length) throw new HttpError(400, "Pick at least one colour, size or language that is different from the master.");
  if (wanted.length > MAX_PER_RUN) throw new HttpError(400, `That's ${wanted.length} variants. Please make at most ${MAX_PER_RUN} at a time.`);

  const existing = new Set((await prisma.template.findMany({ where: { variantOfId: t.id }, select: { variantKey: true } })).map((v) => v.variantKey));
  const todo = wanted.filter((v) => !existing.has(variantKey(v)));
  if (!todo.length) return ok({ created: 0, skipped: wanted.length });

  // one translation call per new language, for every text in the design
  const translations: Record<string, Record<string, string>> = {};
  const needLangs = [...new Set(todo.map((v) => v.lang))].filter((l) => l !== t.languageCode);
  if (needLangs.length) {
    const texts = translatableTexts(doc);
    if (texts.length && !aiConfigured().text) throw new HttpError(503, "Language variants need AI translation, which isn't set up on this server (ANTHROPIC_API_KEY).", "AI_DISABLED");
    for (const lang of needLangs) translations[lang] = await translatePosterTexts(texts, lang);
  }

  // the language must exist (seeded ones may be switched off); publishing in it switches it on for the site's filter
  for (const code of new Set(todo.map((v) => v.lang))) {
    const l = VARIANT_LANGUAGES.find((x) => x.code === code);
    if (!l) continue;
    await prisma.language.upsert({ where: { code }, update: body.publish ? { active: true } : {}, create: { code, name: l.name, nativeName: l.native, active: body.publish } });
  }

  const tagIds = t.tags.map((x) => x.tagId);
  const now = new Date();
  let created = 0;
  for (const spec of todo) {
    const f = getFormat(spec.format);
    const size = f ? { width: f.width, height: f.height } : { width: t.width, height: t.height };
    const design: DesignDoc = buildVariant(doc, spec, size, spec.lang !== t.languageCode ? translations[spec.lang] : undefined);
    const parts = [spec.colour ? COLOURWAY_MAP[spec.colour].name : null, spec.format !== t.format ? f?.name : null, spec.lang !== t.languageCode ? langName(spec.lang) : null].filter(Boolean);
    const title = `${t.title} · ${parts.join(" · ")}`.slice(0, 120);
    const slug = `${slugify(title).slice(0, 80) || "template"}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      await prisma.template.create({
        data: {
          slug, title, description: t.description, format: spec.format, kind: t.kind, width: design.width, height: design.height, design,
          tier: t.tier, isPremium: t.isPremium, status: body.publish ? "PUBLISHED" : "DRAFT", publishedAt: body.publish ? now : null,
          categoryId: t.categoryId, industryId: t.industryId, festivalId: t.festivalId, licenseId: t.licenseId,
          languageCode: spec.lang, createdById: t.createdById, variantOfId: t.id, variantKey: variantKey(spec),
          tags: { create: tagIds.map((tagId) => ({ tagId })) },
        },
      });
      created++;
    } catch (e) {
      // made by a parallel run in the meantime
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  await logActivity(user.id, "template.variants", "template", t.id, { created, publish: body.publish });
  return ok({ created, skipped: wanted.length - created });
});

/** Publishes (or takes down) every variant of this master in one go. */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const user = await apiStaff();
  const { id } = await params;
  const { action } = await parseBody(req, z.object({ action: z.enum(["publish", "unpublish"]) }));
  const { t } = await loadMaster(id);
  const publish = action === "publish";
  const r = await prisma.template.updateMany({
    where: { variantOfId: t.id, status: publish ? "DRAFT" : "PUBLISHED" },
    data: publish ? { status: "PUBLISHED", publishedAt: new Date() } : { status: "DRAFT" },
  });
  if (publish && r.count) {
    const langs = await prisma.template.findMany({ where: { variantOfId: t.id, status: "PUBLISHED" }, distinct: ["languageCode"], select: { languageCode: true } });
    await prisma.language.updateMany({ where: { code: { in: langs.map((l) => l.languageCode) } }, data: { active: true } });
  }
  await logActivity(user.id, `template.variants.${action}`, "template", t.id, { count: r.count });
  return ok({ updated: r.count });
});
