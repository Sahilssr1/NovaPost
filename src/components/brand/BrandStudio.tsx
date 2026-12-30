"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BadgeCheck, Check, CloudOff, Image as ImageIcon, LayoutTemplate, Loader2, MapPin, MoreHorizontal, Pencil, Phone, Plus, Quote, Shapes, Star, Trash2, TriangleAlert } from "lucide-react";
import { api, cn } from "@/lib/client";
import { BRAND_LIMITS, KIT_COLORS, KIT_FONTS, toKit, type BrandAsset, type Kit } from "@/lib/brand";
import { googleFontsHref } from "@/lib/design/fonts";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { AssetGrid, CHECKERS } from "./AssetGrid";
import { BrandTemplates, designThumb, type DesignCard } from "./BrandTemplates";
import { KitPreview, kitFont } from "./KitPreview";
import { ColorsPart, DetailsPart, FontsPart, GuideBox, VoicePart } from "./parts";
import { useKits, type SaveState } from "./useKits";

const PARTS = [
  { key: "templates", label: "Brand templates" },
  { key: "logos", label: "Logos" },
  { key: "colors", label: "Colours" },
  { key: "fonts", label: "Fonts" },
  { key: "voice", label: "Brand voice" },
  { key: "photos", label: "Photos" },
  { key: "graphics", label: "Graphics" },
  { key: "details", label: "Business details" },
] as const;
type Part = (typeof PARTS)[number]["key"];

/** The brand pages: a kit's cover with one tile per part, and a page for each part. */
export function BrandStudio({ initial, designs: first, maxKits, planName, defaultName }: { initial: Kit[]; designs: DesignCard[]; maxKits: number; planName: string; defaultName: string }) {
  const toast = useToast();
  const ask = useConfirm();
  const { kits, now, put, state, errors, change, changeAssets } = useKits(initial, toast.error);
  const [designs, setDesigns] = useState(first);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [menu, setMenu] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const params = useSearchParams();
  const kit = kits.find((k) => k.id === params.get("kit")) ?? kits.find((k) => k.isDefault) ?? kits[0];
  const part = PARTS.find((p) => p.key === params.get("open"));

  /** Opens a kit or one of its parts without asking the server again; the Back button works. */
  const go = (id: string, open?: Part) => {
    window.history.pushState(null, "", `?kit=${encodeURIComponent(id)}${open ? `&open=${open}` : ""}`);
    top.current?.scrollIntoView({ block: "start" });
  };
  useEffect(() => setMenu(false), [params]);

  const canAdd = maxKits < 0 || kits.length < maxKits;
  const create = async () => {
    if (!canAdd) return toast.error({ status: 402, message: `Your ${planName} plan includes ${maxKits} brand kit${maxKits > 1 ? "s" : ""}. Upgrade to add more.` });
    setCreating(true);
    try {
      const r = await api<{ kit: object }>("/api/brand-kits", { method: "POST", json: { name: kits.length ? `Brand ${kits.length + 1}` : "My Brand", businessName: kits.length ? "" : defaultName, colors: KIT_COLORS, fonts: KIT_FONTS } });
      const k = toKit(r.kit);
      put([...now.current, k]);
      go(k.id);
      if (kits.length) setRenaming(true);
    } catch (e) {
      toast.error(e);
    } finally {
      setCreating(false);
    }
  };
  const makeDefault = async (k: Kit) => {
    setMenu(false);
    try {
      await api(`/api/brand-kits/${k.id}`, { method: "PATCH", json: { isDefault: true } });
      put(now.current.map((x) => ({ ...x, isDefault: x.id === k.id })));
      toast.success(`“${k.name}” is now used first in the editor.`);
    } catch (e) {
      toast.error(e);
    }
  };
  const remove = async (k: Kit) => {
    setMenu(false);
    if (!(await ask.confirm({ title: "Delete this brand kit?", message: `“${k.name}” will be deleted for good. Designs you already made stay as they are, and the pictures stay in your uploads.`, confirmLabel: "Delete", danger: true }))) return;
    try {
      await api(`/api/brand-kits/${k.id}`, { method: "DELETE" });
      const rest = now.current.filter((x) => x.id !== k.id);
      put(k.isDefault ? rest.map((x, i) => ({ ...x, isDefault: i === 0 })) : rest);
      window.history.replaceState(null, "", window.location.pathname);
    } catch (e) {
      toast.error(e);
    }
  };

  if (!kit)
    return (
      <EmptyState icon={<BadgeCheck />} title="Create your brand kit" body="Save your logo, colours, fonts and contact details once. Then put them on any design with one tap.">
        <Button onClick={create} loading={creating}><Plus className="size-4" /> Create brand kit</Button>
      </EmptyState>
    );

  const edit = { change, changeAssets };
  const props = { kit, edit, errors };
  const [c1 = "#7955E9", c2 = c1, c3 = c2] = kit.colors;

  return (
    <div ref={top} className="scroll-mt-4">
      {/* the kit's fonts, so samples and the preview show the real letters */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={googleFontsHref()} />

      <div className="mb-4 flex items-center gap-2 overflow-x-auto scrollbar-none">
        {kits.length > 1 && kits.map((k) => (
          <button key={k.id} type="button" aria-pressed={k.id === kit.id} onClick={() => go(k.id)} className={cn("flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition", k.id === kit.id ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-ink/30")}>
            <span className="flex -space-x-1">{k.colors.slice(0, 3).map((c, i) => <span key={i} className="size-3.5 rounded-full ring-1 ring-black/15" style={{ background: c }} />)}</span>
            {k.name}
            {k.isDefault && <Star className="size-3.5 fill-sun text-sun" aria-label="Used first" />}
          </button>
        ))}
        <button type="button" onClick={create} disabled={creating} className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-line px-4 text-sm font-semibold text-muted transition hover:border-brand hover:text-brand">
          {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} New brand kit
        </button>
        <SaveBadge state={state} />
      </div>

      {/* cover in the brand's own colours */}
      <header
        className="relative rounded-[28px] border border-line bg-white px-5 py-9 sm:px-10 sm:py-12"
        style={{ backgroundImage: `radial-gradient(90% 140% at 0% 0%, color-mix(in srgb, ${c1} 38%, transparent), transparent 70%), radial-gradient(80% 140% at 100% 0%, color-mix(in srgb, ${c2} 34%, transparent), transparent 70%), radial-gradient(70% 90% at 55% 100%, color-mix(in srgb, ${c3} 16%, transparent), transparent 70%)` }}
      >
        <div className="flex items-center gap-4 sm:gap-5">
          <button type="button" onClick={() => go(kit.id, "logos")} aria-label={kit.logoUrl ? "Open logos" : "Add your logo"} className="grid size-16 shrink-0 grid-rows-1 place-items-center overflow-hidden rounded-2xl bg-[#fff] text-[#5f6b7a] shadow-sm ring-1 ring-black/5 sm:size-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {kit.logoUrl ? <img src={kit.logoUrl} alt="" className="max-h-full max-w-full object-contain p-2" /> : <span className="flex flex-col items-center text-[11px] font-semibold"><Plus className="size-5" />Logo</span>}
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{kit.name || "Brand kit"}</h1>
            <p className="truncate text-sm text-ink/75">{[kit.businessName !== kit.name && kit.businessName, kit.tagline].filter(Boolean).join(" · ") || "Your logo, colours, fonts and details in one place"}</p>
          </div>
          <div className="relative shrink-0">
            <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="More for this brand kit" className="grid size-10 place-items-center rounded-full hover:bg-ink/10"><MoreHorizontal className="size-5" /></button>
            {menu && (
              <>
                <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenu(false)} />
                <div role="menu" className="absolute right-0 top-full z-40 mt-1 w-52 rounded-2xl border border-line bg-white p-1.5 text-sm font-medium shadow-xl">
                  <button type="button" role="menuitem" onClick={() => { setMenu(false); setRenaming(true); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-paper"><Pencil className="size-4" /> Rename</button>
                  {!kit.isDefault && <button type="button" role="menuitem" onClick={() => makeDefault(kit)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-paper"><Star className="size-4" /> Use first in the editor</button>}
                  <button type="button" role="menuitem" onClick={() => remove(kit)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"><Trash2 className="size-4" /> Delete</button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {part ? (
            <>
              <nav className="-mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Parts of the brand kit">
                <button type="button" onClick={() => go(kit.id)} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-sm font-semibold hover:border-ink/30"><ArrowLeft className="size-4" /> All</button>
                {PARTS.map((p) => (
                  <button key={p.key} ref={p.key === part.key ? (el) => el?.parentElement?.scrollTo({ left: el.offsetLeft - 80 }) : undefined} type="button" aria-current={p.key === part.key ? "page" : undefined} onClick={() => go(kit.id, p.key)} className={cn("min-h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold transition", p.key === part.key ? "bg-ink text-paper" : "text-ink/70 hover:bg-ink/5 hover:text-ink")}>{p.label}</button>
                ))}
              </nav>
              <h2 className="mb-4 font-display text-2xl font-extrabold tracking-tight">{part.label}</h2>
              <div key={`${kit.id}-${part.key}`} className="space-y-5">
                {part.key === "templates" && <BrandTemplates designs={designs} setDesigns={setDesigns} />}
                {part.key === "logos" && <LogosPart {...props} />}
                {part.key === "colors" && <ColorsPart {...props} />}
                {part.key === "fonts" && <FontsPart {...props} />}
                {part.key === "voice" && <VoicePart {...props} />}
                {part.key === "details" && <DetailsPart {...props} />}
                {(part.key === "photos" || part.key === "graphics") && (
                  <>
                    <GuideBox kit={kit} edit={edit} part={part.key} />
                    <AssetGrid
                      items={kit.assets[part.key]}
                      max={BRAND_LIMITS[part.key]}
                      cover={part.key === "photos"}
                      noun={part.key === "photos" ? { one: "photo", many: "photos" } : { one: "graphic", many: "graphics" }}
                      onAdd={(list) => changeAssets(kit.id, (a) => ({ [part.key]: merge(a[part.key], list, BRAND_LIMITS[part.key]) }))}
                      onRemove={(url) => changeAssets(kit.id, (a) => ({ [part.key]: a[part.key].filter((x) => x.url !== url) }))}
                    />
                  </>
                )}
              </div>
            </>
          ) : (
            <Tiles kit={kit} templates={designs.filter((d) => d.brandTemplate)} open={(p) => go(kit.id, p)} />
          )}
        </div>
        <aside className={cn("lg:sticky lg:top-6 lg:self-start", part && !["colors", "fonts", "details", "logos"].includes(part.key) && "hidden lg:block")}>
          <p className="mb-2 text-sm font-semibold text-muted">How it looks</p>
          <div className="mx-auto max-w-[340px] lg:max-w-none"><KitPreview kit={kit} /></div>
          <p className="mt-3 text-xs text-muted">In the editor, open <strong>Brand</strong> and press <strong>Apply my brand</strong> to give any design this look.</p>
        </aside>
      </div>

      <Modal open={renaming} onClose={() => setRenaming(false)} title="Name of this brand kit">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
            if (name) change(kit.id, { name });
            setRenaming(false);
          }}
          className="space-y-4"
        >
          <Input name="name" defaultValue={kit.name} maxLength={60} autoFocus aria-label="Name of the brand kit" onFocus={(e) => e.target.select()} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRenaming(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

const merge = (have: BrandAsset[], add: BrandAsset[], max: number) => [...have, ...add.filter((a) => !have.some((h) => h.url === a.url))].slice(0, max);

function SaveBadge({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  const [Icon, text, tone] =
    state === "saving" ? [Loader2, "Saving…", "text-muted"] as const
    : state === "saved" ? [Check, "Saved", "text-emerald-700 dark:text-emerald-400"] as const
    : state === "check" ? [TriangleAlert, "Check the red field", "text-red-600"] as const
    : [CloudOff, "No internet. Trying again…", "text-red-600"] as const;
  return <span role="status" className={cn("sticky right-0 ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-sm font-semibold", tone)}><Icon className={cn("size-4", state === "saving" && "animate-spin")} /> {text}</span>;
}

/** The main logo is kept apart from the others, but people see one list. */
function LogosPart({ kit, edit }: { kit: Kit; edit: Pick<ReturnType<typeof useKits>, "change" | "changeAssets"> }) {
  const main: BrandAsset[] = kit.logoUrl ? [kit.assets.logos.find((l) => l.url === kit.logoUrl) ?? { url: kit.logoUrl, name: "Main logo" }] : [];
  const others = kit.assets.logos.filter((l) => l.url !== kit.logoUrl);
  const own = (url: string) => url.startsWith("/uploads/");
  return (
    <>
      <GuideBox kit={kit} edit={edit} part="logos" />
      <AssetGrid
        items={[...main, ...others]}
        max={BRAND_LIMITS.logos}
        noun={{ one: "logo", many: "logos" }}
        mainUrl={kit.logoUrl}
        onAdd={(list) => edit.change(kit.id, (k) => ({ ...(k.logoUrl ? {} : { logoUrl: list[0]?.url ?? "" }), assets: { ...k.assets, logos: merge(k.assets.logos, list, BRAND_LIMITS.logos) } }))}
        onRemove={(url) => edit.change(kit.id, (k) => {
          const logos = k.assets.logos.filter((l) => l.url !== url);
          return { ...(k.logoUrl === url ? { logoUrl: logos[0]?.url ?? "" } : {}), assets: { ...k.assets, logos } };
        })}
        onMain={(url) => edit.change(kit.id, (k) => ({
          logoUrl: url,
          // an older main logo that was never in the list stays available
          assets: { ...k.assets, logos: k.logoUrl && own(k.logoUrl) ? merge([{ url: k.logoUrl, name: "Logo" }].filter((x) => !k.assets.logos.some((l) => l.url === x.url)), k.assets.logos, BRAND_LIMITS.logos) : k.assets.logos },
        }))}
      />
      <p className="text-sm text-muted">Best: a PNG with a see-through background, or an SVG. Add a white version too, for dark designs.</p>
    </>
  );
}

/* ---------------- the tiles ---------------- */

function Tiles({ kit, templates, open }: { kit: Kit; templates: DesignCard[]; open: (p: Part) => void }) {
  const { photos, graphics, palettes, voice, lines } = kit.assets;
  const logos = new Set([kit.logoUrl, ...kit.assets.logos.map((l) => l.url)].filter(Boolean)).size;
  const bands = [kit.colors, ...palettes.map((p) => p.colors)].filter((c) => c.length).slice(0, 3);
  const details = [kit.phone, kit.whatsapp, kit.website, kit.email, kit.address, ...Object.values(kit.socials)].filter(Boolean).length;
  const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : "Add");
  const blank = (Icon: typeof Shapes) => <span className="grid size-14 place-items-center rounded-2xl bg-white text-brand shadow-sm"><Icon className="size-6" /></span>;
  const picture = (src: string, cls: string) => <img src={src} alt="" loading="lazy" className={cls} />; // eslint-disable-line @next/next/no-img-element
  const tiles: { part: Part; note: string; art: React.ReactNode; box?: string }[] = [
    { part: "templates", note: count(templates.length, "template", "templates"), art: templates.length ? <span className="flex size-full items-center justify-center gap-2 p-3">{templates.slice(0, 2).map((d) => <span key={d.id} className="grid h-full min-w-0 flex-1 grid-rows-1 place-items-center">{picture(designThumb(d), "max-h-full max-w-full rounded object-contain shadow-sm")}</span>)}</span> : blank(LayoutTemplate) },
    { part: "logos", note: count(logos, "logo", "logos"), box: kit.logoUrl ? CHECKERS : undefined, art: kit.logoUrl ? picture(kit.logoUrl, "max-h-full max-w-full object-contain p-4") : blank(Plus as typeof Shapes) },
    { part: "colors", note: count(1 + palettes.length, "palette", "palettes"), art: <span className="flex size-full flex-col">{bands.map((b, i) => <span key={i} className="flex min-h-0 flex-1">{b.map((c, j) => <span key={j} className="flex-1" style={{ background: c }} />)}</span>)}</span> },
    { part: "fonts", note: kit.fonts.heading ?? "Choose", art: <span className="flex items-baseline gap-2 text-brand"><span className="text-6xl font-bold leading-none" style={kitFont(kit, "heading")}>Aa</span><span className="text-3xl leading-none" style={kitFont(kit, "body")}>अ</span></span> },
    { part: "voice", note: voice.trim() || lines.some(Boolean) ? count(lines.filter(Boolean).length, "ready line", "ready lines").replace(/^Add$/, "Written") : "Add", art: voice.trim() ? <span className="line-clamp-4 px-4 text-center text-sm font-semibold leading-snug text-brand">“{voice.trim()}”</span> : blank(Quote as typeof Shapes) },
    { part: "photos", note: count(photos.length, "photo", "photos"), art: photos.length ? <span className={cn("grid size-full gap-0.5", photos.length > 1 && "grid-cols-2")}>{photos.slice(0, 2).map((p) => <span key={p.url} className="relative overflow-hidden">{picture(p.url, "absolute inset-0 size-full object-cover")}</span>)}</span> : blank(ImageIcon as typeof Shapes) },
    { part: "graphics", note: count(graphics.length, "graphic", "graphics"), box: graphics.length ? CHECKERS : undefined, art: graphics.length ? <span className="flex size-full items-center justify-center gap-2 p-3">{graphics.slice(0, 3).map((g) => <span key={g.url} className="grid h-full min-w-0 flex-1 grid-rows-1 place-items-center">{picture(g.url, "max-h-full max-w-full object-contain")}</span>)}</span> : blank(Shapes) },
    { part: "details", note: count(details, "detail", "details"), art: details ? <span className="w-full space-y-1.5 px-4 text-left text-xs"><b className="block truncate text-sm">{kit.businessName || kit.name}</b>{(kit.phone || kit.whatsapp) && <span className="flex items-center gap-1.5"><Phone className="size-3.5 shrink-0 text-brand" />{kit.phone || kit.whatsapp}</span>}{kit.address && <span className="flex items-center gap-1.5"><MapPin className="size-3.5 shrink-0 text-brand" /><span className="truncate">{kit.address}</span></span>}</span> : blank(Phone as typeof Shapes) },
  ];
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
      {tiles.map((t) => (
        <li key={t.part} className="min-w-0">
          <button type="button" onClick={() => open(t.part)} className="group block w-full text-left">
            <span className={cn("grid aspect-[3/2] grid-rows-1 place-items-center overflow-hidden rounded-2xl ring-1 ring-line transition group-hover:ring-2 group-hover:ring-brand", t.box ?? "bg-brand-soft/60")}>{t.art}</span>
            <span className="mt-2 block font-semibold">{PARTS.find((p) => p.key === t.part)!.label}</span>
            <span className={cn("block truncate text-sm", t.note === "Add" || t.note === "Choose" ? "font-semibold text-brand" : "text-muted")}>{t.note}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
