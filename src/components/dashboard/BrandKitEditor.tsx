"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Phone, Globe, MapPin, Plus, Star, Trash2, X, Mail } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { FONTS } from "@/lib/design/fonts";

const SCRIPT_LABEL: Record<string, string> = { devanagari: " (हिन्दी)", gujarati: " (ગુજરાતી)", tamil: " (தமிழ்)", bengali: " (বাংলা)" };

export type Kit = {
  id: string; name: string; businessName: string; tagline: string; logoUrl: string; phone: string; whatsapp: string; website: string; email: string; address: string;
  colors: string[]; fonts: { heading?: string; body?: string }; socials: { instagram?: string; facebook?: string; youtube?: string; x?: string; linkedin?: string }; isDefault: boolean;
};
const BLANK: Omit<Kit, "id" | "isDefault"> = { name: "My Brand", businessName: "", tagline: "", logoUrl: "", phone: "", whatsapp: "", website: "", email: "", address: "", colors: ["#7955E9", "#FF6B4A", "#101828"], fonts: {}, socials: {} };
const SOCIALS = ["instagram", "facebook", "youtube", "x", "linkedin"] as const;

export function BrandKitEditor({ initial, maxKits, planName, defaultName }: { initial: Kit[]; maxKits: number; planName: string; defaultName: string }) {
  const [kits, setKits] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(initial[0]?.id ?? null);
  const [draft, setDraft] = useState<Omit<Kit, "id" | "isDefault">>(() => strip(initial[0]) ?? { ...BLANK, businessName: defaultName });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const logoInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();
  const active = kits.find((k) => k.id === activeId) ?? null;
  const dirty = JSON.stringify(draft) !== JSON.stringify(strip(active) ?? null);
  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const pick = (k: Kit | null) => {
    setActiveId(k?.id ?? null);
    setDraft(strip(k) ?? { ...BLANK, name: `Brand ${kits.length + 1}` });
    setErrors({});
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      if (active) {
        const r = await api<{ kit: Kit }>(`/api/brand-kits/${active.id}`, { method: "PATCH", json: draft });
        setKits((x) => x.map((k) => (k.id === active.id ? normalise(r.kit) : k)));
      } else {
        const r = await api<{ kit: Kit }>("/api/brand-kits", { method: "POST", json: draft });
        const k = normalise(r.kit);
        setKits((x) => [...x.map((y) => (k.isDefault ? { ...y, isDefault: false } : y)), k]);
        setActiveId(k.id);
      }
      toast.success("Brand kit saved");
      router.refresh();
    } catch (e) {
      const fe = (e as { data?: { issues?: { fieldErrors?: Record<string, string[]> } } }).data?.issues?.fieldErrors;
      if (fe) setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };
  const makeDefault = async () => {
    if (!active) return;
    try {
      await api(`/api/brand-kits/${active.id}`, { method: "PATCH", json: { isDefault: true } });
      setKits((x) => x.map((k) => ({ ...k, isDefault: k.id === active.id })));
    } catch (e) {
      toast.error(e);
    }
  };
  const remove = async () => {
    if (!active) return;
    try {
      await api(`/api/brand-kits/${active.id}`, { method: "DELETE" });
      const rest = kits.filter((k) => k.id !== active.id);
      setKits(rest);
      pick(rest[0] ?? null);
      setDeleting(false);
      router.refresh();
    } catch (e) {
      toast.error(e);
    }
  };
  const uploadLogo = async (f: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const r = await api<{ upload: { url: string } }>("/api/uploads", { method: "POST", body: fd });
      set("logoUrl", r.upload.url);
    } catch (e) {
      toast.error(e);
    } finally {
      setUploading(false);
    }
  };
  const canAdd = maxKits < 0 || kits.length < maxKits;

  return (
    <>
      {/* kit switcher */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {kits.map((k) => (
          <button key={k.id} type="button" onClick={() => pick(k)} className={cn("flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition", k.id === activeId ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink/30")}>
            <span className="flex -space-x-1">{k.colors.slice(0, 3).map((c) => <span key={c} className="size-3.5 rounded-full ring-2 ring-white" style={{ background: c }} />)}</span>
            {k.name}
            {k.isDefault && <Star className="size-3.5 fill-sun text-sun" aria-label="Default" />}
          </button>
        ))}
        {kits.length > 0 && (
          <button type="button" onClick={() => (canAdd ? pick(null) : toast.info(`Your ${planName} plan includes ${maxKits} brand kit${maxKits > 1 ? "s" : ""}. Upgrade to add more.`))} className={cn("flex items-center gap-1.5 rounded-full border border-dashed px-3.5 py-1.5 text-sm font-semibold", !activeId ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:border-brand hover:text-brand")}>
            <Plus className="size-4" /> New kit
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <form
          id="brand-kit-form"
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Card title="Logo & name">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="shrink-0">
                <div className="grid size-28 place-items-center overflow-hidden rounded-2xl bg-[repeating-conic-gradient(#F1F3F7_0%_25%,#fff_0%_50%)] bg-[length:14px_14px] ring-1 ring-line">
                  {draft.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={draft.logoUrl} alt="Your logo" className="max-h-full max-w-full object-contain p-2" />
                  ) : (
                    <ImagePlus className="size-7 text-muted" />
                  )}
                </div>
                <div className="mt-2 flex gap-1.5">
                  <Button type="button" size="sm" variant="outline" loading={uploading} onClick={() => logoInput.current?.click()}>{draft.logoUrl ? "Change" : "Upload"}</Button>
                  {draft.logoUrl && <Button type="button" size="sm" variant="ghost" onClick={() => set("logoUrl", "")} aria-label="Remove logo"><X className="size-4" /></Button>}
                </div>
                <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ""; }} />
              </div>
              <div className="grid flex-1 gap-4 sm:grid-cols-2">
                <Field label="Kit name" error={errors.name}><Input value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={60} required /></Field>
                <Field label="Business name" error={errors.businessName}><Input value={draft.businessName} onChange={(e) => set("businessName", e.target.value)} maxLength={80} placeholder="Sharma Sweets" /></Field>
                <div className="sm:col-span-2"><Field label="Tagline" error={errors.tagline}><Input value={draft.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={120} placeholder="Taste of tradition since 1985" /></Field></div>
              </div>
            </div>
          </Card>

          <Card title="Contact details" hint="Shown in the footer strip of templates.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone" error={errors.phone}><Input value={draft.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" placeholder="+91 98765 43210" /></Field>
              <Field label="WhatsApp" error={errors.whatsapp}><Input value={draft.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} inputMode="tel" placeholder="+91 98765 43210" /></Field>
              <Field label="Website" error={errors.website}><Input value={draft.website} onChange={(e) => set("website", e.target.value)} placeholder="www.yourbusiness.in" /></Field>
              <Field label="Email" error={errors.email}><Input type="email" value={draft.email} onChange={(e) => set("email", e.target.value)} placeholder="hello@yourbusiness.in" /></Field>
              <div className="sm:col-span-2"><Field label="Address" error={errors.address}><Textarea rows={2} value={draft.address} onChange={(e) => set("address", e.target.value)} maxLength={200} placeholder="Shop 12, MG Road, Jaipur" /></Field></div>
            </div>
          </Card>

          <Card title="Brand colours" hint="Up to 8. The first is your main colour.">
            <div className="flex flex-wrap items-center gap-3">
              {draft.colors.map((c, i) => (
                <div key={i} className="group relative">
                  <label className="block size-14 cursor-pointer overflow-hidden rounded-2xl ring-1 ring-black/10" style={{ background: c }} title={c}>
                    <input type="color" value={c} onChange={(e) => set("colors", draft.colors.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))} className="sr-only" aria-label={`Colour ${i + 1}`} />
                  </label>
                  <button type="button" onClick={() => set("colors", draft.colors.filter((_, j) => j !== i))} aria-label={`Remove colour ${c}`} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-white text-muted shadow ring-1 ring-line hover:text-red-600">
                    <X className="size-3" />
                  </button>
                  <p className="mt-1 text-center font-mono text-[10px] text-muted">{c}</p>
                </div>
              ))}
              {draft.colors.length < 8 && (
                <button type="button" onClick={() => set("colors", [...draft.colors, "#FFD447"])} className="mb-4 grid size-14 place-items-center rounded-2xl border-2 border-dashed border-line text-muted hover:border-brand hover:text-brand" aria-label="Add colour">
                  <Plus className="size-5" />
                </button>
              )}
            </div>
            {errors.colors && <p className="mt-2 text-sm text-red-600">{errors.colors}</p>}
          </Card>

          <Card title="Fonts">
            <div className="grid gap-4 sm:grid-cols-2">
              {(["heading", "body"] as const).map((k) => (
                <Field key={k} label={k === "heading" ? "Heading font" : "Body font"}>
                  <Select value={draft.fonts[k] ?? ""} onChange={(e) => set("fonts", { ...draft.fonts, [k]: e.target.value || undefined })}>
                    <option value="">Keep template font</option>
                    {FONTS.map((f) => <option key={f.family} value={f.family}>{f.family}{SCRIPT_LABEL[f.category] ?? ""}</option>)}
                  </Select>
                </Field>
              ))}
            </div>
          </Card>

          <Card title="Social handles">
            <div className="grid gap-4 sm:grid-cols-2">
              {SOCIALS.map((s) => (
                <Field key={s} label={s === "x" ? "X (Twitter)" : s[0].toUpperCase() + s.slice(1)}>
                  <Input value={draft.socials[s] ?? ""} onChange={(e) => set("socials", { ...draft.socials, [s]: e.target.value || undefined })} placeholder="@yourbusiness" maxLength={80} />
                </Field>
              ))}
            </div>
          </Card>

          {/* at the end of the form, never floating: a floating bar covered the fields */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-3">
            <Button type="submit" loading={saving} disabled={!dirty && !!active}>
              <Check className="size-4" /> {active ? "Save changes" : "Create brand kit"}
            </Button>
            {active && !active.isDefault && <Button type="button" variant="outline" onClick={makeDefault}><Star className="size-4" /> Make default</Button>}
            {active && <Button type="button" variant="ghost" className="ml-auto !text-red-600" onClick={() => setDeleting(true)}><Trash2 className="size-4" /> Delete</Button>}
            {dirty && active && <span className="text-sm text-muted">Unsaved changes</span>}
          </div>
        </form>

        {/* live preview */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 text-sm font-semibold text-muted">Preview</p>
          <Preview kit={draft} />
          {/* always in reach on wide screens, where the preview stays in view */}
          <div className="mt-4 hidden lg:block">
            <Button type="submit" form="brand-kit-form" loading={saving} disabled={!dirty && !!active} className="w-full">
              <Check className="size-4" /> {active ? "Save changes" : "Create brand kit"}
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted">In the editor, open the <strong>Brand</strong> tab and tap “Apply my details” to fill a template with these.</p>
        </aside>
      </div>

      <Modal open={deleting} onClose={() => setDeleting(false)} title="Delete this brand kit?">
        <p className="text-muted">“{active?.name}” will be permanently deleted. Designs you already made keep their details.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleting(false)}>Cancel</Button>
          <Button onClick={remove} className="!bg-red-600 hover:!bg-red-700">Delete</Button>
        </div>
      </Modal>
    </>
  );
}

function Preview({ kit }: { kit: Omit<Kit, "id" | "isDefault"> }) {
  const [main = "#7955E9", accent = "#FF6B4A", dark = "#101828"] = kit.colors;
  return (
    <div className="overflow-hidden rounded-3xl shadow-card ring-1 ring-line" style={{ fontFamily: kit.fonts.body }}>
      <div className="relative aspect-square p-6 text-white" style={{ background: main }}>
        <div className="absolute -right-10 -top-10 size-40 rounded-full opacity-60" style={{ background: accent }} />
        <p className="relative text-xs font-semibold uppercase tracking-widest opacity-80">Festive offer</p>
        <p className="relative mt-2 text-4xl font-extrabold leading-none" style={{ fontFamily: kit.fonts.heading }}>Flat 20% off</p>
        <p className="relative mt-2 text-sm opacity-85">{kit.tagline || "Your tagline appears here"}</p>
      </div>
      <div className="flex items-center gap-3 p-4" style={{ background: "#fff", color: dark }}>
        <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper">
          {kit.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={kit.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-lg font-bold" style={{ color: main }}>{(kit.businessName || "B")[0]}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate text-sm font-bold">{kit.businessName || "Your Business Name"}</p>
          {kit.address && <p className="flex items-center gap-1 truncate opacity-70"><MapPin className="size-3 shrink-0" />{kit.address}</p>}
        </div>
        <div className="shrink-0 space-y-0.5 text-right text-[11px] opacity-80">
          {kit.phone && <p className="flex items-center justify-end gap-1"><Phone className="size-3" />{kit.phone}</p>}
          {kit.website && <p className="flex items-center justify-end gap-1"><Globe className="size-3" />{kit.website}</p>}
          {!kit.website && kit.email && <p className="flex items-center justify-end gap-1"><Mail className="size-3" />{kit.email}</p>}
        </div>
      </div>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function strip(k: Kit | null | undefined): Omit<Kit, "id" | "isDefault"> | null {
  if (!k) return null;
  const { id: _id, isDefault: _d, ...rest } = k;
  return rest;
}

function normalise(k: Kit): Kit {
  const n = k as unknown as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    id: k.id, isDefault: k.isDefault, name: s(n.name), businessName: s(n.businessName), tagline: s(n.tagline), logoUrl: s(n.logoUrl), phone: s(n.phone), whatsapp: s(n.whatsapp),
    website: s(n.website), email: s(n.email), address: s(n.address), colors: (n.colors as string[]) ?? [], fonts: (n.fonts as Kit["fonts"]) ?? {}, socials: (n.socials as Kit["socials"]) ?? {},
  };
}
