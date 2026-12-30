"use client";
import { useEffect, useState } from "react";
import { Check, ChevronUp, Loader2, Pencil, Pipette, Plus, Star, Trash2, X } from "lucide-react";
import { cn } from "@/lib/client";
import { BRAND_LIMITS, FONT_STYLES, INK, fontOf, startingColors, type Guide, type GuidePart, type Kit } from "@/lib/brand";
import { FONTS } from "@/lib/design/fonts";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { kitFont } from "./KitPreview";
import { logoColors } from "./logo-colors";
import type { useKits } from "./useKits";

export type PartProps = { kit: Kit; edit: Pick<ReturnType<typeof useKits>, "change" | "changeAssets">; errors: Record<string, string> };

export const Card = ({ title, hint, right, children }: { title: React.ReactNode; hint?: string; right?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-3xl border border-line bg-white p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h3 className="font-display text-lg font-bold">{title}</h3>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      {right}
    </div>
    <div className="mt-4">{children}</div>
  </section>
);

const linesOf = (s: string) => s.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);

/* ---------------- guidelines ---------------- */

const GUIDE_HINTS: Record<GuidePart, { note: string; dos: string; donts: string }> = {
  logos: { note: "How should the logo be used?", dos: "Keep empty space around it\nUse the white logo on dark photos", donts: "Don't stretch it\nDon't change its colours" },
  colors: { note: "What feeling should the colours give?", dos: "Dark green for headings\nGold only for prices", donts: "No red backgrounds" },
  fonts: { note: "How do the fonts work together?", dos: "Big titles in the title font\nHindi text in Mukta", donts: "No long text in capital letters" },
  voice: { note: "Anything else about how you write?", dos: "Use simple words\nWrite namaste, not hello", donts: "No false promises" },
  photos: { note: "What should your photos look like?", dos: "Bright daylight photos\nShow the real product", donts: "No blurry pictures" },
  graphics: { note: "Which graphics fit your brand?", dos: "Round shapes\nThin line icons", donts: "Not more than two in one design" },
};

/** Notes with a Do and a Don't list. Closed while empty, so it never gets in the way. */
export function GuideBox({ kit, edit, part }: Omit<PartProps, "errors"> & { part: GuidePart }) {
  const guide: Guide = kit.assets.guides[part] ?? { note: "", dos: "", donts: "" };
  const [open, setOpen] = useState(false);
  const filled = !!(guide.note.trim() || guide.dos.trim() || guide.donts.trim());
  const set = (patch: Partial<Guide>) => edit.changeAssets(kit.id, (a) => ({ guides: { ...a.guides, [part]: { ...(a.guides[part] ?? { note: "", dos: "", donts: "" }), ...patch } } }));
  const hint = GUIDE_HINTS[part];
  if (!open && !filled)
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-3xl border border-dashed border-line px-5 py-4 text-left transition hover:border-brand">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Plus className="size-4" /></span>
        <span className="min-w-0"><span className="block text-sm font-semibold">Add guidelines</span><span className="block text-sm text-muted">What to do and what to avoid. Useful when others design for you.</span></span>
      </button>
    );
  return (
    <Card title="Guidelines" right={<Button size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? <><Check className="size-4" /> Done</> : <><Pencil className="size-4" /> Edit</>}</Button>}>
      {open ? (
        <div className="space-y-4">
          <Textarea rows={2} value={guide.note} maxLength={BRAND_LIMITS.guide} onChange={(e) => set({ note: e.target.value })} placeholder={hint.note} aria-label="Guidelines" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Do" hint="One per line"><Textarea rows={4} value={guide.dos} maxLength={BRAND_LIMITS.guide} onChange={(e) => set({ dos: e.target.value })} placeholder={hint.dos} aria-label="Do" /></Field>
            <Field label="Don't" hint="One per line"><Textarea rows={4} value={guide.donts} maxLength={BRAND_LIMITS.guide} onChange={(e) => set({ donts: e.target.value })} placeholder={hint.donts} aria-label="Don't" /></Field>
          </div>
        </div>
      ) : (
        <GuideText guide={guide} />
      )}
    </Card>
  );
}

export function GuideText({ guide, small }: { guide: Guide; small?: boolean }) {
  const list = (title: string, text: string, good: boolean) => {
    const all = linesOf(text);
    if (!all.length) return null;
    const Icon = good ? Check : X;
    return (
      <div className={cn("rounded-2xl bg-paper", small ? "p-2.5" : "p-4")}>
        <p className={cn("mb-1.5 flex items-center gap-1.5 text-sm font-semibold", good ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400")}><Icon className="size-4" /> {title}</p>
        <ul className={cn("list-disc space-y-1 pl-5", small ? "text-xs" : "text-sm")}>{all.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </div>
    );
  };
  return (
    <div className={small ? "space-y-2" : "space-y-3"}>
      {guide.note.trim() && <p className={cn("whitespace-pre-line", small ? "text-xs" : "text-[15px]")}>{guide.note}</p>}
      <div className={cn("grid gap-3", !small && guide.dos.trim() && guide.donts.trim() && "sm:grid-cols-2")}>
        {list("Do", guide.dos, true)}
        {list("Don't", guide.donts, false)}
      </div>
    </div>
  );
}

/* ---------------- colours ---------------- */

function Swatch({ color, first, onChange, onRemove, onFirst }: { color: string; first: boolean; onChange: (c: string) => void; onRemove: () => void; onFirst?: () => void }) {
  const [text, setText] = useState(color);
  useEffect(() => setText(color), [color]);
  const typed = (v: string) => {
    setText(v);
    const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(v.trim());
    if (m && m[1].length === 6) onChange(`#${m[1]}`.toUpperCase());
  };
  const leave = () => {
    const m = /^#?([0-9a-f]{3})$/i.exec(text.trim());
    if (m) onChange(`#${[...m[1]].map((x) => x + x).join("")}`.toUpperCase());
    else setText(color);
  };
  return (
    <div className="group relative w-[84px]">
      <label className="block h-16 cursor-pointer rounded-2xl ring-1 ring-black/10 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-coral dark:ring-white/20" style={{ background: color }} title="Change this colour">
        <input type="color" value={color} onChange={(e) => onChange(e.target.value.toUpperCase())} className="sr-only" aria-label={`Change colour ${color}`} />
      </label>
      {first && <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-[#fff] px-1.5 text-[10px] font-bold text-[#101828] shadow-sm">Main</span>}
      <div className="absolute -right-1.5 -top-1.5 flex gap-0.5 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        {onFirst && !first && <button type="button" onClick={onFirst} aria-label={`Make ${color} the main colour`} title="Make this the main colour" className="grid size-6 place-items-center rounded-full bg-night text-white shadow hover:text-sun"><Star className="size-3" /></button>}
        <button type="button" onClick={onRemove} aria-label={`Remove colour ${color}`} title="Remove" className="grid size-6 place-items-center rounded-full bg-night text-white shadow hover:text-coral"><X className="size-3" /></button>
      </div>
      <input value={text} onChange={(e) => typed(e.target.value)} onBlur={leave} maxLength={7} spellCheck={false} aria-label={`Colour code ${color}`} className="mt-1.5 w-full rounded-lg border border-transparent bg-transparent py-0.5 text-center font-mono text-xs uppercase text-muted hover:border-line focus:border-brand focus:text-ink focus:outline-none" />
    </div>
  );
}

function Swatches({ colors, onChange, marked }: { colors: string[]; onChange: (c: string[]) => void; marked?: boolean }) {
  return (
    <div className="flex flex-wrap gap-3">
      {colors.map((c, i) => (
        <Swatch
          key={i}
          color={c}
          first={!!marked && i === 0}
          onChange={(v) => onChange(colors.map((x, j) => (j === i ? v : x)))}
          onRemove={() => onChange(colors.filter((_, j) => j !== i))}
          onFirst={marked ? () => onChange([c, ...colors.filter((_, j) => j !== i)]) : undefined}
        />
      ))}
      {colors.length < BRAND_LIMITS.colors && (
        <button type="button" onClick={() => onChange([...colors, ["#FFD447", "#0B6E4F", "#1D3557", "#E63946", "#FFFFFF"].find((c) => !colors.includes(c)) ?? "#888888"])} aria-label="Add a colour" className="grid h-16 w-[84px] place-items-center rounded-2xl border-2 border-dashed border-line text-muted transition hover:border-brand hover:text-brand">
          <Plus className="size-5" />
        </button>
      )}
    </div>
  );
}

export function ColorsPart({ kit, edit, errors }: PartProps) {
  const toast = useToast();
  const [reading, setReading] = useState(false);
  const { palettes } = kit.assets;
  const setPalette = (i: number, patch: Partial<(typeof palettes)[number]>) => edit.changeAssets(kit.id, (a) => ({ palettes: a.palettes.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const addPalette = (name: string, colors: string[]) => edit.changeAssets(kit.id, (a) => (a.palettes.length < BRAND_LIMITS.palettes ? { palettes: [...a.palettes, { name, colors }] } : {}));
  const fromLogo = async () => {
    setReading(true);
    try {
      const found = await logoColors(kit.logoUrl);
      if (!found.length) toast.info("The logo has no clear colours to take.");
      else if (!kit.colors.length || startingColors(kit.colors)) {
        edit.change(kit.id, { colors: found });
        toast.success("Your main colours now come from your logo.");
      } else {
        addPalette("Logo colours", found);
        toast.success("Added as a new palette: Logo colours.");
      }
    } catch {
      toast.info("The logo couldn't be read. Try uploading it again as a PNG.");
    } finally {
      setReading(false);
    }
  };
  const full = palettes.length >= BRAND_LIMITS.palettes;
  return (
    <>
      <GuideBox kit={kit} edit={edit} part="colors" />
      <Card
        title="Main colours"
        hint="Used first when you apply your brand. Tap a colour to change it, or type its code."
        right={kit.logoUrl && (!full || startingColors(kit.colors)) ? <Button size="sm" variant="outline" onClick={fromLogo} disabled={reading}>{reading ? <Loader2 className="size-4 animate-spin" /> : <Pipette className="size-4" />} Take colours from my logo</Button> : undefined}
      >
        <Swatches marked colors={kit.colors} onChange={(colors) => edit.change(kit.id, { colors })} />
        {errors[`${kit.id}.colors`] && <p className="mt-2 text-sm text-red-600">{errors[`${kit.id}.colors`]}</p>}
      </Card>
      {palettes.map((p, i) => (
        <Card
          key={i}
          title={<input value={p.name} maxLength={40} onChange={(e) => setPalette(i, { name: e.target.value })} placeholder="Name this palette" aria-label="Palette name" className="-ml-2 w-full rounded-lg border border-transparent bg-transparent px-2 py-0.5 hover:border-line focus:border-brand focus:outline-none" />}
          right={
            <span className="flex gap-1">
              {p.colors.length > 0 && (
                <Button size="sm" variant="ghost" onClick={() => edit.change(kit.id, (k) => ({ colors: p.colors, assets: { ...k.assets, palettes: k.assets.palettes.map((x, j) => (j === i ? { name: "Earlier main colours", colors: k.colors } : x)) } }))}><ChevronUp className="size-4" /> Make main</Button>
              )}
              <Button size="sm" variant="ghost" aria-label={`Delete palette ${p.name}`} onClick={() => edit.changeAssets(kit.id, (a) => ({ palettes: a.palettes.filter((_, j) => j !== i) }))}><Trash2 className="size-4" /></Button>
            </span>
          }
        >
          <Swatches colors={p.colors} onChange={(colors) => setPalette(i, { colors })} />
        </Card>
      ))}
      {!full && <Button variant="outline" onClick={() => addPalette(`Palette ${palettes.length + 2}`, [kit.colors[0] ?? "#7955E9", "#FFFFFF", INK])}><Plus className="size-4" /> Add palette</Button>}
    </>
  );
}

/* ---------------- fonts ---------------- */

const GROUPS: [string, (c: string) => boolean][] = [
  ["English", (c) => !["devanagari", "gujarati", "tamil", "bengali"].includes(c)],
  ["हिन्दी / मराठी", (c) => c === "devanagari"],
  ["ગુજરાતી", (c) => c === "gujarati"],
  ["தமிழ்", (c) => c === "tamil"],
  ["বাংলা", (c) => c === "bengali"],
];
const FONT_OPTIONS = GROUPS.map(([label, has]) => (
  <optgroup key={label} label={label}>
    {FONTS.filter((f) => has(f.category)).map((f) => <option key={f.family} value={f.family}>{f.family}</option>)}
  </optgroup>
));
const PX: Record<(typeof FONT_STYLES)[number]["key"], string> = { title: "text-4xl", subtitle: "text-2xl", heading: "text-3xl", subheading: "text-xl", body: "text-base", quote: "text-xl", caption: "text-sm" };

export function FontsPart({ kit, edit }: PartProps) {
  return (
    <>
      <GuideBox kit={kit} edit={edit} part="fonts" />
      <Card title="Text styles" hint="Set Heading and Body text first. The others follow them until you choose something else.">
        <ul className="divide-y divide-line">
          {FONT_STYLES.map((s) => {
            const now = fontOf(kit.fonts, s.key);
            const script = FONTS.find((f) => f.family === now)?.category;
            const sample = script === "devanagari" ? "आज ही पधारें" : script === "gujarati" ? "આજે જ પધારો" : script === "tamil" ? "இன்றே வாருங்கள்" : script === "bengali" ? "আজই আসুন" : s.sample;
            return (
              <li key={s.key} className="grid items-center gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_230px]">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-muted">{s.label}</p>
                  <p className={cn("break-words leading-tight", PX[s.key], s.key === "quote" && "italic")} style={{ ...kitFont(kit, s.key), fontWeight: s.weight }}>{sample}</p>
                </div>
                <Select value={kit.fonts[s.key] ?? ""} aria-label={`Font for ${s.label}`} onChange={(e) => edit.change(kit.id, (k) => ({ fonts: { ...k.fonts, [s.key]: e.target.value || undefined } }))}>
                  <option value="">{s.from ? `Same as ${FONT_STYLES.find((x) => x.key === s.from)?.label}` : "Keep the template's font"}</option>
                  {FONT_OPTIONS}
                </Select>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

/* ---------------- brand voice ---------------- */

const TONES = ["Friendly and warm", "Festive and joyful", "Simple and clear", "Premium and calm", "Fun and bold", "Trusted for years"];

export function VoicePart({ kit, edit }: PartProps) {
  const { voice, lines } = kit.assets;
  const setLines = (fn: (l: string[]) => string[]) => edit.changeAssets(kit.id, (a) => ({ lines: fn(a.lines).slice(0, BRAND_LIMITS.lines) }));
  return (
    <>
      <GuideBox kit={kit} edit={edit} part="voice" />
      <Card title="How your brand speaks" hint="Keep the same tone in every design. You will see this in the editor while you write.">
        <Textarea rows={4} value={voice} maxLength={BRAND_LIMITS.voice} onChange={(e) => edit.changeAssets(kit.id, () => ({ voice: e.target.value }))} placeholder="We speak like a friendly neighbour. Short sentences, simple Hindi or English, always polite." aria-label="Brand voice" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {TONES.filter((t) => !voice.includes(t)).map((t) => (
            <button key={t} type="button" onClick={() => edit.changeAssets(kit.id, (a) => ({ voice: `${a.voice.trim()}${a.voice.trim() ? " " : ""}${t}.`.slice(0, BRAND_LIMITS.voice) }))} className="rounded-full border border-line px-3 py-1.5 text-sm font-medium text-ink/75 transition hover:border-brand hover:text-brand">+ {t}</button>
          ))}
          <span className="ml-auto text-xs tabular-nums text-muted">{voice.length} / {BRAND_LIMITS.voice}</span>
        </div>
      </Card>
      <Card title="Ready lines" hint="Offers and phrases you use often. In the editor, one tap puts them in the design.">
        <ul className="space-y-2">
          {lines.map((l, i) => (
            <li key={i} className="flex gap-2">
              <Input value={l} maxLength={BRAND_LIMITS.line} autoFocus={!l && i === lines.length - 1} onChange={(e) => setLines((x) => x.map((y, j) => (j === i ? e.target.value : y)))} onKeyDown={(e) => { if (e.key === "Enter" && l.trim()) setLines((x) => [...x, ""]); }} placeholder={["Free home delivery within 5 km", "आपका विश्वास, हमारी पहचान", "Open on Sunday too"][i % 3]} aria-label={`Line ${i + 1}`} />
              <Button variant="ghost" aria-label={`Delete line ${i + 1}`} className="!px-3" onClick={() => setLines((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </li>
          ))}
        </ul>
        {lines.length < BRAND_LIMITS.lines && <Button size="sm" variant="outline" className={lines.length ? "mt-3" : ""} onClick={() => setLines((x) => [...x, ""])}><Plus className="size-4" /> Add a line</Button>}
      </Card>
    </>
  );
}

/* ---------------- business details ---------------- */

const SOCIALS = [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["x", "X (Twitter)"], ["linkedin", "LinkedIn"]] as const;

export function DetailsPart({ kit, edit, errors }: PartProps) {
  const text = (k: "businessName" | "tagline" | "phone" | "whatsapp" | "website" | "email" | "address") => ({ value: kit[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => edit.change(kit.id, { [k]: e.target.value }) });
  const wrong = (k: string) => errors[`${kit.id}.${k}`];
  return (
    <>
      <Card title="Business details" hint="These fill the name, phone and address in every template.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" htmlFor="bk-name" error={wrong("businessName")}><Input id="bk-name" {...text("businessName")} maxLength={80} placeholder="Sharma Sweets" /></Field>
          <Field label="Tagline" htmlFor="bk-tag" error={wrong("tagline")}><Input id="bk-tag" {...text("tagline")} maxLength={120} placeholder="Taste of tradition since 1985" /></Field>
          <Field label="Phone" htmlFor="bk-phone" error={wrong("phone")}><Input id="bk-phone" {...text("phone")} inputMode="tel" maxLength={20} placeholder="+91 98765 43210" /></Field>
          <Field label="WhatsApp" htmlFor="bk-wa" error={wrong("whatsapp")}><Input id="bk-wa" {...text("whatsapp")} inputMode="tel" maxLength={20} placeholder="+91 98765 43210" /></Field>
          <Field label="Website" htmlFor="bk-web" error={wrong("website")}><Input id="bk-web" {...text("website")} maxLength={120} placeholder="www.yourbusiness.in" /></Field>
          <Field label="Email" htmlFor="bk-mail" error={wrong("email")}><Input id="bk-mail" type="email" {...text("email")} maxLength={120} placeholder="hello@yourbusiness.in" /></Field>
          <div className="sm:col-span-2"><Field label="Address" htmlFor="bk-addr" error={wrong("address")}><Textarea id="bk-addr" rows={2} {...text("address")} maxLength={200} placeholder="Shop 12, MG Road, Jaipur" /></Field></div>
        </div>
      </Card>
      <Card title="Social media">
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIALS.map(([k, label]) => (
            <Field key={k} label={label} htmlFor={`bk-${k}`}><Input id={`bk-${k}`} value={kit.socials[k] ?? ""} onChange={(e) => edit.change(kit.id, (x) => ({ socials: { ...x.socials, [k]: e.target.value || undefined } }))} placeholder="@yourbusiness" maxLength={80} /></Field>
          ))}
        </div>
      </Card>
    </>
  );
}
