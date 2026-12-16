"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Languages, Palette, Ruler, Sparkles } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Field";
import { PageHead, Panel, StatusPill } from "@/components/admin/ui";
import { thumbSrc } from "@/lib/thumbs";
import { useAdminHref } from "./useAdminHref";
import { VARIANT_ENGINE_VERSION, variantKey, variantSpecs, type ColourwayKey } from "@/lib/design/variants";

type Data = {
  master: { id: string; title: string; format: string; kind: string; width: number; height: number; languageCode: string; status: string; tier: string; updatedAt: string };
  colourways: { key: ColourwayKey; name: string; hue: number; swatch: string; useful: boolean }[];
  recolourable: boolean;
  formats: { key: string; name: string; width: number; height: number }[];
  languages: { code: string; name: string }[];
  texts: number;
  ai: boolean;
  variants: { id: string; title: string; status: string; format: string; languageCode: string; variantKey: string | null; width: number; height: number; updatedAt: string; thumbnailUrl: string | null }[];
  max: number;
};

const ORIGINAL = "original";
const toggle = <T,>(set: T[], v: T) => (set.includes(v) ? set.filter((x) => x !== v) : [...set, v]);

export function VariantStudio({ id }: { id: string }) {
  const toast = useToast();
  const ah = useAdminHref();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [colours, setColours] = useState<string[]>([ORIGINAL]);
  const [formats, setFormats] = useState<string[]>([]);
  const [langs, setLangs] = useState<string[]>([]);
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<Data>(`/api/admin/templates/${id}/variants`);
      setData(d);
      setFormats((f) => (f.length ? f : [d.master.format]));
      setLangs((l) => (l.length ? l : [d.master.languageCode]));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load this template.");
    }
  }, [id]);
  useEffect(() => void load(), [load]);

  const plan = useMemo(() => {
    if (!data) return { specs: [], fresh: 0 };
    const specs = variantSpecs(
      { format: data.master.format, lang: data.master.languageCode },
      colours.map((c) => (c === ORIGINAL ? null : (c as ColourwayKey))),
      formats,
      langs,
    );
    const have = new Set(data.variants.map((v) => v.variantKey));
    return { specs, fresh: specs.filter((s) => !have.has(variantKey(s))).length };
  }, [data, colours, formats, langs]);

  if (error) return <Panel><p className="text-sm text-red-700">{error}</p></Panel>;
  if (!data) return <div className="skeleton h-96 rounded-2xl" />;
  const { master } = data;
  const v = `&v=${new Date(master.updatedAt).getTime()}.${VARIANT_ENGINE_VERSION}`;
  const newLangs = langs.filter((l) => l !== master.languageCode);
  const tooMany = plan.specs.length > data.max;
  const drafts = data.variants.filter((x) => x.status === "DRAFT").length;

  const make = async () => {
    setBusy(true);
    try {
      const r = await api<{ created: number; skipped: number }>(`/api/admin/templates/${id}/variants`, { method: "POST", json: { colours, formats, languages: langs, publish } });
      toast.success(r.created ? `${r.created} variant${r.created === 1 ? "" : "s"} made${publish ? " and published" : " as drafts"}` : "Those variants already exist");
      await load();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const publishAll = async (action: "publish" | "unpublish") => {
    try {
      const r = await api<{ updated: number }>(`/api/admin/templates/${id}/variants`, { method: "PATCH", json: { action } });
      toast.success(`${r.updated} variant${r.updated === 1 ? "" : "s"} ${action === "publish" ? "published" : "taken down"}`);
      await load();
    } catch (e) {
      toast.error(e);
    }
  };

  // a few sample previews of what will be made (colour × size; translation happens when they're created)
  const samples = plan.specs.slice(0, 8);
  const fmtName = (k: string) => data.formats.find((f) => f.key === k)?.name ?? k;
  const langLabel = (c: string) => data.languages.find((l) => l.code === c)?.name ?? c;

  return (
    <>
      <Link href={ah("/admin/templates")} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Templates
      </Link>
      <PageHead title="Make variants" sub={`Turn “${master.title}” into more templates: other colours, sizes and languages.`} />

      <div className="grid items-start gap-6 xl:grid-cols-[280px_1fr]">
        <Panel className="xl:sticky xl:top-6">
          <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-paper ring-1 ring-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/templates/${master.id}/preview?w=480${v}`} alt="" className="max-h-full max-w-full object-contain" />
          </div>
          <p className="mt-3 font-semibold">{master.title}</p>
          <p className="text-sm text-muted">{fmtName(master.format)} · {master.width} × {master.height} · {langLabel(master.languageCode)}</p>
          <p className="mt-1 text-sm text-muted">Variants copy its tier, category, festival and tags.</p>
          <p className="mt-3 flex items-center gap-2 text-sm"><StatusPill status={master.status} /> {data.variants.length} variant{data.variants.length === 1 ? "" : "s"} so far</p>
        </Panel>

        <div className="min-w-0 space-y-5">
          <Panel title="1. Colours" action={<Palette className="size-4 text-muted" />}>
            {!data.recolourable ? (
              <p className="text-sm text-muted">This design is only black, white and grey, so it can't be recoloured. Sizes and languages still work.</p>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">Each colour turns the whole design to a new colour family and keeps its light and dark parts, so text stays readable. White, black and photos don't change.</p>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  <ColourCard label="Original colours" on={colours.includes(ORIGINAL)} onClick={() => setColours((x) => toggle(x, ORIGINAL))} src={`/api/templates/${master.id}/preview?w=240${v}`} />
                  {data.colourways.map((c) => (
                    <ColourCard
                      key={c.key}
                      label={c.name}
                      swatch={c.swatch}
                      note={c.useful ? undefined : "Close to the original"}
                      on={colours.includes(c.key)}
                      onClick={() => setColours((x) => toggle(x, c.key))}
                      src={`/api/templates/${master.id}/preview?w=240&colour=${c.key}${v}`}
                    />
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <button type="button" className="font-semibold text-brand hover:underline" onClick={() => setColours([ORIGINAL, ...data.colourways.filter((c) => c.useful).map((c) => c.key)])}>Select all</button>
                  <button type="button" className="font-semibold text-muted hover:text-ink" onClick={() => setColours([ORIGINAL])}>Original only</button>
                </div>
              </>
            )}
          </Panel>

          <Panel title="2. Sizes" action={<Ruler className="size-4 text-muted" />}>
            <p className="mb-3 text-sm text-muted">The layout is spread out to fit each size. Check the previews: very different shapes (like a wide banner from a square post) may need a small fix in the editor.</p>
            <div className="flex flex-wrap gap-2">
              {data.formats.map((f) => (
                <Chip key={f.key} on={formats.includes(f.key)} onClick={() => setFormats((x) => toggle(x, f.key))}>
                  {f.name} <span className="font-normal opacity-70">{f.width}×{f.height}</span>
                  {f.key === master.format && <span className="font-normal opacity-70"> · original</span>}
                </Chip>
              ))}
            </div>
          </Panel>

          <Panel title="3. Languages" action={<Languages className="size-4 text-muted" />}>
            <p className="mb-3 text-sm text-muted">
              {data.texts === 0
                ? "This design has no text to translate."
                : `The ${data.texts} text${data.texts === 1 ? "" : "s"} in the design are translated with AI and given a font for that script. Phone numbers, emails and links stay as they are. Read them once before publishing.`}
            </p>
            {!data.ai && data.texts > 0 && <p className="mb-3 rounded-lg bg-sun-soft px-3 py-2 text-sm text-[#7A5B00]">AI isn't set up on this server (ANTHROPIC_API_KEY), so only the original language is available.</p>}
            <div className="flex flex-wrap gap-2">
              {data.languages.map((l) => {
                const own = l.code === master.languageCode;
                return (
                  <Chip key={l.code} on={langs.includes(l.code)} disabled={!own && (!data.ai || data.texts === 0)} onClick={() => setLangs((x) => toggle(x, l.code))}>
                    {l.name}{own && <span className="font-normal opacity-70"> · original</span>}
                  </Chip>
                );
              })}
            </div>
          </Panel>

          {samples.length > 0 && (
            <Panel title="Preview">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {samples.map((s) => (
                  <li key={variantKey(s)} className="min-w-0">
                    <div className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-paper ring-1 ring-line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/templates/${master.id}/preview?w=320&layout=variant&format=${s.format}${s.colour ? `&colour=${s.colour}` : ""}${v}`} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted">
                      {[s.colour ? data.colourways.find((c) => c.key === s.colour)?.name : "Original", fmtName(s.format), langLabel(s.lang)].join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
              {newLangs.length > 0 && <p className="mt-3 text-xs text-muted">Previews show the original text. It's translated when the variants are made.</p>}
              {plan.specs.length > samples.length && <p className="mt-1 text-xs text-muted">Showing {samples.length} of {plan.specs.length}.</p>}
            </Panel>
          )}

          <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-night px-5 py-4 text-white shadow-xl">
            <div className="min-w-0">
              <p className="font-display text-lg font-bold">
                {plan.fresh} new variant{plan.fresh === 1 ? "" : "s"}
                {plan.specs.length !== plan.fresh && <span className="text-sm font-normal text-white/70"> · {plan.specs.length - plan.fresh} already made</span>}
              </p>
              <p className="text-sm text-white/70">
                {tooMany ? `Too many at once. Make at most ${data.max} per click.` : `${Math.max(1, colours.length)} colour${colours.length === 1 ? "" : "s"} × ${Math.max(1, formats.length)} size${formats.length === 1 ? "" : "s"} × ${Math.max(1, langs.length)} language${langs.length === 1 ? "" : "s"}`}
                {newLangs.length > 0 && plan.fresh > 0 ? " · translating takes up to a minute" : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="rounded-full bg-white/15 py-1.5 pl-2 pr-4"><Toggle checked={publish} onChange={setPublish} label="Publish straight away" /></span>
              <Button variant="sun" onClick={make} loading={busy} disabled={busy || plan.fresh === 0 || tooMany}>
                <Sparkles className="size-4" /> Make {plan.fresh || ""} variant{plan.fresh === 1 ? "" : "s"}
              </Button>
            </div>
          </div>

          {data.variants.length > 0 && (
            <Panel
              title={`Variants made (${data.variants.length})`}
              action={
                <div className="flex gap-2">
                  {drafts > 0 && <Button size="sm" onClick={() => publishAll("publish")}>Publish {drafts} draft{drafts === 1 ? "" : "s"}</Button>}
                  {data.variants.length > drafts && <Button size="sm" variant="outline" onClick={() => publishAll("unpublish")}>Unpublish all</Button>}
                </div>
              }
            >
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {data.variants.map((x) => (
                  <li key={x.id} className="min-w-0">
                    <Link href={ah(`/admin/templates/${x.id}/edit`)} className="block" aria-label={`Edit ${x.title}`}>
                      <span className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-paper ring-1 ring-line">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={thumbSrc(x)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                      </span>
                    </Link>
                    <p className="mt-1 truncate text-xs font-semibold" title={x.title}>{x.title.replace(`${master.title} · `, "")}</p>
                    <StatusPill status={x.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function ColourCard({ label, swatch, note, on, onClick, src }: { label: string; swatch?: string; note?: string; on: boolean; onClick: () => void; src: string }) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-pressed={on} className={cn("relative w-full rounded-xl border-2 p-1.5 text-left transition-colors", on ? "border-brand bg-brand-soft/40" : "border-line hover:border-ink/30", note && !on && "opacity-60")}>
        <span className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
        </span>
        <span className="mt-1.5 flex items-center gap-1.5 px-0.5 text-xs font-semibold">
          {swatch && <span className="size-3 shrink-0 rounded-full ring-1 ring-line" style={{ background: swatch }} />}
          <span className="truncate">{label}</span>
        </span>
        {note && <span className="block px-0.5 text-[11px] text-muted">{note}</span>}
        {on && <span className="absolute right-2.5 top-2.5 grid size-6 place-items-center rounded-full bg-brand text-white shadow"><Check className="size-3.5" /></span>}
      </button>
    </li>
  );
}

function Chip({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={cn(
        "inline-flex min-h-10 items-center gap-1 rounded-full border px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        on ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-ink/30",
      )}
    >
      {on && <Check className="size-3.5" />}
      {children}
    </button>
  );
}
