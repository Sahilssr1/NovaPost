"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Blend, Check, Copy, Eye, EyeOff, FileUp, Layers3, MoreVertical, Pencil, Plus, Search, Settings2, Trash2, X } from "lucide-react";
import { api, cn } from "@/lib/client";
import { thumbSrc } from "@/lib/thumbs";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/Field";
import { StatusPill, dateIN } from "./ui";
import { useAdminHref } from "./useAdminHref";
import { TIERS, TIER_INFO, asTier, type Tier } from "@/lib/tiers";

type Opt = { id: string; name: string };
export type TemplateOptions = {
  categories: Opt[];
  festivals: Opt[];
  industries: Opt[];
  languages: { code: string; name: string }[];
  licenses: Opt[];
  formats: { key: string; name: string; video: boolean; width: number; height: number }[];
  layouts: string[];
  palettes: { key: string; name: string; colors: string[] }[];
};
type Item = {
  id: string; slug: string; title: string; format: string; kind: string; status: string; isPremium: boolean; tier: string; isFeatured: boolean; isTrending: boolean;
  useCount: number; thumbnailUrl: string | null; updatedAt: string; width: number; height: number; languageCode: string; variantOfId?: string | null;
  category: { name: string } | null; festival: { name: string } | null; industry: { name: string } | null;
};
type Resp = { total: number; page: number; pages: number; items: Item[] };
const TABS = [
  { key: "", label: "All" },
  { key: "PUBLISHED", label: "Live" },
  { key: "DRAFT", label: "Drafts" },
  { key: "ARCHIVED", label: "Archived" },
];

export function TemplatesManager({ options, canDelete }: { options: TemplateOptions; canDelete: boolean }) {
  const toast = useToast();
  const ah = useAdminHref();
  const params = useSearchParams();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Resp | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const [creating, setCreating] = useState(params.get("new") === "1");
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [tier, setTier] = useState<string>("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkTier, setBulkTier] = useState<Tier>("PREMIUM");
  const [bulkBusy, setBulkBusy] = useState(false);
  const togglePick = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const load = useCallback(async () => {
    try {
      const sp = new URLSearchParams({ page: String(page) });
      if (status) sp.set("status", status);
      if (query) sp.set("q", query);
      if (tier) sp.set("tier", tier);
      setData(await api<Resp>(`/api/admin/templates?${sp}`));
    } catch (e) {
      toast.error(e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status, query, tier]);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(q.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menu]);

  async function setLive(t: Item, live: boolean) {
    try {
      await api(`/api/admin/templates/${t.id}`, { method: "PATCH", json: { status: live ? "PUBLISHED" : "DRAFT" } });
      toast.success(live ? `"${t.title}" is live` : `"${t.title}" is back to draft`);
      load();
    } catch (e) {
      toast.error(e);
    }
  }
  async function duplicate(t: Item) {
    try {
      await api(`/api/admin/templates/${t.id}`, { method: "POST", json: { action: "duplicate" } });
      toast.success(`Copied "${t.title}" as a draft`);
      load();
    } catch (e) {
      toast.error(e);
    }
  }
  async function remove(t: Item) {
    try {
      await api(`/api/admin/templates/${t.id}`, { method: "DELETE" });
      toast.success(`Deleted "${t.title}"`);
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(e);
    }
  }

  async function applyBulkTier() {
    setBulkBusy(true);
    try {
      const r = await api<{ updated: number }>("/api/admin/templates/bulk", { method: "POST", json: { ids: [...picked], tier: bulkTier } });
      toast.success(`${r.updated} template${r.updated === 1 ? "" : "s"} set to ${TIER_INFO[bulkTier].label}`);
      setPicked(new Set());
      load();
    } catch (e) {
      toast.error(e);
    } finally {
      setBulkBusy(false);
    }
  }

  const fmtName = (k: string) => options.formats.find((f) => f.key === k)?.name ?? k;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-line bg-white p-1 shadow-card" role="tablist" aria-label="Template status">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={status === t.key}
              onClick={() => {
                setStatus(t.key);
                setPage(1);
              }}
              className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold transition", status === t.key ? "bg-night text-white" : "text-ink/70 hover:bg-paper")}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="relative order-last w-full min-w-0 sm:order-none sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
          <span className="sr-only">Search templates</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title" className="pl-10" />
        </label>
        <Select
          aria-label="Filter by tier"
          value={tier}
          onChange={(e) => {
            setTier(e.target.value);
            setPage(1);
          }}
          className="!w-auto"
        >
          <option value="">All tiers</option>
          {TIERS.map((x) => (
            <option key={x} value={x}>{TIER_INFO[x].label}</option>
          ))}
        </Select>
        <span className="text-sm text-muted">{data ? `${data.total.toLocaleString("en-IN")} templates` : "Loading…"}</span>
        <Link href={ah("/admin/templates/import")} className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink shadow-sm hover:bg-paper">
          <FileUp className="size-4" /> Import PSD / SVG
        </Link>
        <button onClick={() => setCreating(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-deep">
          <Plus className="size-4" /> New template
        </button>
      </div>

      {picked.size > 0 && (
        <div className="sticky top-2 z-30 mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-night px-4 py-3 text-white shadow-xl">
          <span className="text-sm font-bold">{picked.size} selected</span>
          <button onClick={() => setPicked(new Set(data?.items.map((t) => t.id)))} className="text-sm font-semibold text-white/70 underline-offset-2 hover:underline">Select all on page</button>
          <span className="ml-auto flex items-center gap-2">
            <Layers3 className="size-4 text-sun" />
            <span className="text-sm text-white/80">Set tier</span>
            <select value={bulkTier} onChange={(e) => setBulkTier(e.target.value as Tier)} aria-label="Tier for selected templates" className="rounded-lg bg-white/10 px-2 py-1.5 text-sm font-semibold text-white [&>option]:text-ink">
              {TIERS.map((x) => (
                <option key={x} value={x}>{TIER_INFO[x].label}</option>
              ))}
            </select>
            <button disabled={bulkBusy} onClick={applyBulkTier} className="rounded-lg bg-sun px-3 py-1.5 text-sm font-bold text-ink disabled:opacity-50">{bulkBusy ? "Saving…" : "Apply"}</button>
            <button onClick={() => setPicked(new Set())} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10" aria-label="Clear selection"><X className="size-4" /></button>
          </span>
        </div>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
        {!data &&
          Array.from({ length: 10 }).map((_, i) => (
            <li key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-white shadow-card" />
          ))}
        {data?.items.length === 0 && <li className="col-span-full rounded-2xl border border-dashed border-line bg-white py-14 text-center text-muted">No templates here yet.</li>}
        {data?.items.map((t) => (
          <li key={t.id} className={cn("group relative flex min-w-0 flex-col rounded-2xl border bg-white shadow-card", picked.has(t.id) ? "border-brand ring-2 ring-brand" : "border-line", menu === t.id && "z-30")}>
            {/* no overflow-hidden on the card: it would cut off the ⋮ menu */}
            <div className="relative overflow-hidden rounded-t-2xl">
            <Link href={ah(`/admin/templates/${t.id}/edit`)} className="relative grid aspect-square place-items-center bg-paper p-3" aria-label={`Edit design of ${t.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbSrc(t)} alt="" loading="lazy" className="max-h-full max-w-full rounded-md object-contain shadow-sm" />
              <span className="absolute left-2 top-2">
                <StatusPill status={t.status} />
              </span>
              {asTier(t.tier, t.isPremium) !== "ESSENTIALS" && (
                <span className={cn("absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", TIER_INFO[asTier(t.tier, t.isPremium)].badge)}>{TIER_INFO[asTier(t.tier, t.isPremium)].short}</span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => togglePick(t.id)}
              aria-pressed={picked.has(t.id)}
              aria-label={`Select ${t.title}`}
              className={cn(
                "absolute bottom-2 left-2 grid size-7 place-items-center rounded-lg border-2 shadow transition",
                picked.has(t.id) ? "border-brand bg-brand text-white" : "border-line bg-white text-transparent hover:text-muted",
                picked.size === 0 && !picked.has(t.id) && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
              )}
            >
              <Check className="size-4" />
            </button>
            </div>
            <div className="flex flex-1 flex-col gap-1 p-3">
              <div className="flex items-start gap-1">
                <p className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold leading-snug">{t.title}</p>
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenu(menu === t.id ? null : t.id);
                    }}
                    className="-mr-1 rounded-lg p-1 text-muted hover:bg-paper hover:text-ink"
                    aria-label={`Actions for ${t.title}`}
                    aria-expanded={menu === t.id}
                  >
                    <MoreVertical className="size-4" />
                  </button>
                  {menu === t.id && (
                    <div className="absolute right-0 top-8 z-20 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 text-sm shadow-xl" onClick={(e) => e.stopPropagation()}>
                      <MenuBtn icon={Pencil} label="Edit design" href={ah(`/admin/templates/${t.id}/edit`)} />
                      <MenuBtn icon={Settings2} label="Details" onClick={() => (setDetails(t.id), setMenu(null))} />
                      {t.status === "PUBLISHED" ? (
                        <MenuBtn icon={EyeOff} label="Unpublish" onClick={() => (setLive(t, false), setMenu(null))} />
                      ) : (
                        <MenuBtn icon={Eye} label="Publish" onClick={() => (setLive(t, true), setMenu(null))} />
                      )}
                      <MenuBtn icon={Copy} label="Duplicate" onClick={() => (duplicate(t), setMenu(null))} />
                      {!t.variantOfId && <MenuBtn icon={Blend} label="Make variants" href={ah(`/admin/templates/${t.id}/variants`)} />}
                      {canDelete && <MenuBtn icon={Trash2} label="Delete" danger onClick={() => (setDeleting(t), setMenu(null))} />}
                    </div>
                  )}
                </div>
              </div>
              <p className="truncate text-xs text-muted">
                {fmtName(t.format)}
                {t.festival ? ` · ${t.festival.name}` : t.category ? ` · ${t.category.name}` : ""}
              </p>
              <p className="mt-auto pt-1 text-[11px] text-muted">
                {t.variantOfId ? "Variant · " : ""}{t.useCount} uses · {dateIN(t.updatedAt)}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {data && data.pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold disabled:opacity-40">
            ← Prev
          </button>
          <span className="text-muted">
            Page {data.page} of {data.pages}
          </span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold disabled:opacity-40">
            Next →
          </button>
        </div>
      )}

      <NewTemplateModal open={creating} onClose={() => setCreating(false)} options={options} />
      <DetailsModal id={details} onClose={() => setDetails(null)} onSaved={load} options={options} />
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete this template?">
        <p className="text-sm text-muted">
          “{deleting?.title}” will be removed for everyone. Designs users already made from it are kept. This can’t be undone — to hide it instead, unpublish it.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => setDeleting(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
            Cancel
          </button>
          <button onClick={() => deleting && remove(deleting)} className="rounded-xl bg-[#D92D20] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B42318]">
            Delete template
          </button>
        </div>
      </Modal>
    </>
  );
}

function MenuBtn({ icon: Icon, label, onClick, href, danger }: { icon: React.ComponentType<{ className?: string }>; label: string; onClick?: () => void; href?: string; danger?: boolean }) {
  const cls = cn("flex w-full items-center gap-2.5 px-3 py-2 text-left font-medium hover:bg-paper", danger && "text-[#C2392F]");
  return href ? (
    <Link href={href} className={cls}>
      <Icon className="size-4" /> {label}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      <Icon className="size-4" /> {label}
    </button>
  );
}

export function TaxonomySelects({ v, set, options }: { v: Record<string, string>; set: (k: string, val: string) => void; options: TemplateOptions }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Category" htmlFor="tp-cat">
        <Select id="tp-cat" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
          <option value="">None</option>
          {options.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Festival / event" htmlFor="tp-fest">
        <Select id="tp-fest" value={v.festivalId} onChange={(e) => set("festivalId", e.target.value)}>
          <option value="">None</option>
          {options.festivals.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Industry" htmlFor="tp-ind">
        <Select id="tp-ind" value={v.industryId} onChange={(e) => set("industryId", e.target.value)}>
          <option value="">None</option>
          {options.industries.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Language" htmlFor="tp-lang">
        <Select id="tp-lang" value={v.languageCode} onChange={(e) => set("languageCode", e.target.value)}>
          {options.languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

const nullIfEmpty = (s: string) => (s ? s : null);

function NewTemplateModal({ open, onClose, options }: { open: boolean; onClose: () => void; options: TemplateOptions }) {
  const toast = useToast();
  const router = useRouter();
  const ah = useAdminHref();
  const [mode, setMode] = useState<"recipe" | "blank" | "json">("recipe");
  const [v, setV] = useState<Record<string, string>>({
    title: "", format: "instagram-post", categoryId: "", festivalId: "", industryId: "", languageCode: "en",
    layout: options.layouts[0], palette: options.palettes[0]?.key ?? "", headline: "", kicker: "", sub: "", cta: "", badge: "", json: "",
  });
  const [newTier, setNewTier] = useState<Tier>("ESSENTIALS");
  const [hindi, setHindi] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k: string, val: string) => setV((x) => ({ ...x, [k]: val }));
  const fmt = options.formats.find((f) => f.key === v.format);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    let design: unknown;
    if (mode === "json") {
      try {
        design = JSON.parse(v.json);
      } catch {
        toast.error({ message: "That JSON isn't valid — check for a missing comma or bracket." });
        return;
      }
    }
    setSaving(true);
    try {
      const body = {
        title: v.title, format: v.format, kind: fmt?.video ? "VIDEO" : "STATIC", status: "DRAFT", tier: newTier,
        categoryId: nullIfEmpty(v.categoryId), festivalId: nullIfEmpty(v.festivalId), industryId: nullIfEmpty(v.industryId), languageCode: v.languageCode,
        ...(mode === "recipe"
          ? { recipe: { layout: v.layout, palette: v.palette, headline: v.headline || v.title, kicker: v.kicker || undefined, sub: v.sub || undefined, cta: v.cta || undefined, badge: v.badge || undefined, hindi } }
          : {}),
        ...(mode === "json" ? { design } : {}),
      };
      const res = await api<{ template: { id: string } }>("/api/admin/templates", { method: "POST", json: body });
      toast.success("Template created as a draft — opening the editor");
      router.push(ah(`/admin/templates/${res.template.id}/edit`));
    } catch (err) {
      toast.error(err);
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New template" width="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="How to start">
          {(
            [
              ["recipe", "Generate", "Pick a layout and colours"],
              ["blank", "Blank", "Start from an empty canvas"],
              ["json", "Import JSON", "Paste a design file"],
            ] as const
          ).map(([k, label, hint]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={mode === k}
              onClick={() => setMode(k)}
              className={cn("rounded-xl border p-3 text-left transition", mode === k ? "border-brand bg-brand-soft" : "border-line hover:bg-paper")}
            >
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted">{hint}</span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" htmlFor="nt-title">
            <Input id="nt-title" required minLength={2} maxLength={120} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Diwali Sale Poster" />
          </Field>
          <Field label="Size" htmlFor="nt-format" hint={fmt ? `${fmt.width} × ${fmt.height}px${fmt.video ? " · animated" : ""}` : undefined}>
            <Select id="nt-format" value={v.format} onChange={(e) => set("format", e.target.value)}>
              {options.formats.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {mode === "recipe" && (
          <div className="space-y-3 rounded-2xl bg-paper p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Layout" htmlFor="nt-layout">
                <Select id="nt-layout" value={v.layout} onChange={(e) => set("layout", e.target.value)}>
                  {options.layouts.map((l) => (
                    <option key={l} value={l}>
                      {l[0].toUpperCase() + l.slice(1)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Colours" htmlFor="nt-palette">
                <Select id="nt-palette" value={v.palette} onChange={(e) => set("palette", e.target.value)}>
                  {options.palettes.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex gap-1.5" aria-hidden>
              {options.palettes.find((p) => p.key === v.palette)?.colors.map((c) => (
                <span key={c} className="size-6 rounded-full border border-black/10" style={{ background: c }} />
              ))}
            </div>
            <Field label="Headline" htmlFor="nt-head" hint="Leave empty to use the title">
              <Input id="nt-head" maxLength={120} value={v.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Happy Diwali" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Small line above (optional)" htmlFor="nt-kicker">
                <Input id="nt-kicker" maxLength={80} value={v.kicker} onChange={(e) => set("kicker", e.target.value)} placeholder="Wishing you" />
              </Field>
              <Field label="Badge (optional)" htmlFor="nt-badge">
                <Input id="nt-badge" maxLength={40} value={v.badge} onChange={(e) => set("badge", e.target.value)} placeholder="Flat 30% off" />
              </Field>
              <Field label="Sub-text (optional)" htmlFor="nt-sub">
                <Input id="nt-sub" maxLength={200} value={v.sub} onChange={(e) => set("sub", e.target.value)} placeholder="May the festival of lights…" />
              </Field>
              <Field label="Button text (optional)" htmlFor="nt-cta">
                <Input id="nt-cta" maxLength={40} value={v.cta} onChange={(e) => set("cta", e.target.value)} placeholder="Order now" />
              </Field>
            </div>
            <Toggle checked={hindi} onChange={setHindi} label="Hindi text (uses Devanagari fonts)" />
          </div>
        )}

        {mode === "json" && (
          <Field label="Design JSON" htmlFor="nt-json" hint="A design exported from the editor or written by hand. Its own size overrides the size above.">
            <Textarea id="nt-json" required rows={8} value={v.json} onChange={(e) => set("json", e.target.value)} className="font-mono !text-xs" placeholder='{ "schemaVersion": 1, "width": 1080, "height": 1080, "pages": [ … ] }' />
          </Field>
        )}

        <details className="rounded-2xl border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold">Category, festival, industry & language</summary>
          <div className="pt-3">
            <TaxonomySelects v={v} set={set} options={options} />
          </div>
        </details>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-sm font-semibold">
            Tier
            <Select value={newTier} onChange={(e) => setNewTier(e.target.value as Tier)} className="!w-auto">
              {TIERS.map((x) => (
                <option key={x} value={x}>{TIER_INFO[x].label}</option>
              ))}
            </Select>
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
              Cancel
            </button>
            <button disabled={saving} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-50">
              {saving ? "Creating…" : "Create & open editor"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

type Full = {
  id: string; title: string; description: string | null; status: string; categoryId: string | null; festivalId: string | null; industryId: string | null;
  languageCode: string; licenseId: string | null; isPremium: boolean; tier: string; isFeatured: boolean; isTrending: boolean; tags: string[]; slug: string;
};

function DetailsModal({ id, onClose, onSaved, options }: { id: string | null; onClose: () => void; onSaved: () => void; options: TemplateOptions }) {
  const toast = useToast();
  const ah = useAdminHref();
  const [t, setT] = useState<Full | null>(null);
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setT(null);
    if (!id) return;
    api<{ template: Full }>(`/api/admin/templates/${id}`)
      .then((r) => {
        setT(r.template);
        setTags(r.template.tags.join(", "));
      })
      .catch((e) => toast.error(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const set = (k: string, val: unknown) => setT((x) => (x ? { ...x, [k]: val } : x));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!t) return;
    setSaving(true);
    try {
      await api(`/api/admin/templates/${t.id}`, {
        method: "PATCH",
        json: {
          title: t.title, description: t.description || undefined, status: t.status, categoryId: t.categoryId || null, festivalId: t.festivalId || null,
          industryId: t.industryId || null, languageCode: t.languageCode, licenseId: t.licenseId || null, tier: asTier(t.tier, t.isPremium), isFeatured: t.isFeatured, isTrending: t.isTrending,
          tags: tags.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 30),
        },
      });
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={!!id} onClose={onClose} title="Template details" width="max-w-2xl">
      {!t ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-11 animate-pulse rounded-xl bg-ink/5" />
          ))}
        </div>
      ) : (
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
            <Field label="Title" htmlFor="td-title">
              <Input id="td-title" required minLength={2} maxLength={120} value={t.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label="Status" htmlFor="td-status">
              <Select id="td-status" value={t.status} onChange={(e) => set("status", e.target.value)}>
                <option value="PUBLISHED">Live</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </Field>
          </div>
          <Field label="Description (optional)" htmlFor="td-desc">
            <Textarea id="td-desc" rows={2} maxLength={500} value={t.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <TaxonomySelects
            v={{ categoryId: t.categoryId ?? "", festivalId: t.festivalId ?? "", industryId: t.industryId ?? "", languageCode: t.languageCode }}
            set={(k, val) => set(k, val)}
            options={options}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Licence" htmlFor="td-lic">
              <Select id="td-lic" value={t.licenseId ?? ""} onChange={(e) => set("licenseId", e.target.value)}>
                <option value="">None</option>
                {options.licenses.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Search tags" htmlFor="td-tags" hint="Separate with commas">
              <Input id="td-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="diwali, sale, offer" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-paper p-4">
            <label className="flex items-center gap-2 text-sm font-semibold">
              Tier
              <Select value={asTier(t.tier, t.isPremium)} onChange={(e) => set("tier", e.target.value)} className="!w-auto">
                {TIERS.map((x) => (
                  <option key={x} value={x}>{TIER_INFO[x].label}</option>
                ))}
              </Select>
            </label>
            <Toggle checked={t.isFeatured} onChange={(x) => set("isFeatured", x)} label="Featured" />
            <Toggle checked={t.isTrending} onChange={(x) => set("isTrending", x)} label="Trending" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Link href={ah(`/admin/templates/${t.id}/edit`)} className="text-sm font-semibold text-brand hover:underline">
              Edit the design →
            </Link>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
                Cancel
              </button>
              <button disabled={saving} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-50">
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
