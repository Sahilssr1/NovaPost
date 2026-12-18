"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Hourglass, Plus, Send, Trash2, Wallet, XCircle } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { rupees, type CreatorConfig } from "@/lib/creator-rules";
import { TIERS, TIER_INFO, isTier } from "@/lib/tiers";
import { thumbSrc } from "@/lib/thumbs";
import { fieldErrors } from "./CreatorApply";

type Balance = { heldPaise: number; availablePaise: number; paidPaise: number; downloads: number };
type Tpl = { id: string; title: string; status: string; tier: string; width: number; height: number; reviewNote: string | null; submittedAt: string | null; useCount: number; updatedAt: string; thumbnailUrl: string | null; paidDownloads: number; earnedPaise: number };
type DesignRow = { id: string; title: string; width: number; height: number; thumbnailUrl: string | null; updatedAt: string };
type Payout = { id: string; amountPaise: number; upiId: string; reference: string; createdAt: string };
type Opt = { id: string; name: string };
type Options = { categories: Opt[]; festivals: Opt[]; industries: Opt[]; languages: { code: string; name: string }[] };
type Profile = { displayName: string; bio: string; portfolioUrl: string; upiId: string; pan: string };

const STATUS: Record<string, { label: string; icon: typeof Clock; tone: string }> = {
  PENDING_REVIEW: { label: "In review", icon: Hourglass, tone: "bg-sun-soft text-[#7A5B00]" },
  PUBLISHED: { label: "Live", icon: CheckCircle2, tone: "bg-mint-soft text-[#0F6B4F]" },
  REJECTED: { label: "Needs changes", icon: XCircle, tone: "bg-coral-soft text-[#C2392F]" },
  ARCHIVED: { label: "Taken down", icon: XCircle, tone: "bg-ink/5 text-muted" },
};
const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function CreatorStudio(props: { profile: Profile; config: CreatorConfig; balance: Balance; templates: Tpl[]; designs: DesignRow[]; payouts: Payout[]; options: Options }) {
  const { profile, config, balance, templates, designs, payouts, options } = props;
  const [submitOpen, setSubmitOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const live = templates.filter((t) => t.status === "PUBLISHED").length;
  const short = Math.max(0, config.minPayoutPaise - balance.availablePaise);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">Creator</p>
          <h1 className="truncate font-display text-2xl font-extrabold sm:text-3xl">{profile.displayName}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => setDetailsOpen(true)}>Payout details</Button>
          <Button onClick={() => setSubmitOpen(true)} disabled={!config.enabled}><Plus className="size-4" /> Submit a design</Button>
        </div>
      </header>

      <section aria-label="Earnings" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ready to pay" value={rupees(balance.availablePaise)} className="col-span-2 lg:col-span-1" note={balance.availablePaise === 0 ? `Payouts start at ${rupees(config.minPayoutPaise)}` : short > 0 ? `${rupees(short)} more to reach the ${rupees(config.minPayoutPaise)} minimum` : "Paid in the next monthly payout"} strong />
        <Stat label="On hold" value={rupees(balance.heldPaise)} note={`Held ${config.holdDays} days first`} />
        <Stat label="Paid to you" value={rupees(balance.paidPaise)} note={`To ${profile.upiId}`} />
        <Stat className="col-span-2 lg:col-span-1" label="Paid downloads" value={balance.downloads.toLocaleString("en-IN")} note={`${live} template${live === 1 ? "" : "s"} live`} />
      </section>

      <section className="rounded-card border border-line bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-bold">Your templates</h2>
          <span className="text-sm text-muted">{templates.length} submitted</span>
        </div>
        {templates.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-semibold">Nothing submitted yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Make a design in the editor, then submit it here. We review new templates within 2–3 working days.</p>
            <Button className="mt-5" onClick={() => setSubmitOpen(true)} disabled={!config.enabled}><Plus className="size-4" /> Submit a design</Button>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {templates.map((t) => <TemplateRow key={t.id} t={t} />)}
          </ul>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="rounded-card border border-line bg-white">
          <h2 className="border-b border-line px-5 py-4 font-display text-lg font-bold">Payouts</h2>
          {payouts.length === 0 ? (
            <p className="px-5 py-8 text-sm text-muted">No payouts yet. Once your ready balance reaches {rupees(config.minPayoutPaise)}, it's sent with the monthly payout.</p>
          ) : (
            <ul className="divide-y divide-line">
              {payouts.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <span className="flex items-center gap-3"><Wallet className="size-4 text-muted" /><span><b>{rupees(p.amountPaise)}</b> to {p.upiId}</span></span>
                  <span className="text-muted">{date(p.createdAt)} · Ref {p.reference}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="rounded-card border border-line bg-white p-5">
          <h2 className="font-display text-lg font-bold">Earnings per download</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {TIERS.map((t) => (
              <li key={t} className="flex justify-between py-2"><span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ring-1 ring-line ${TIER_INFO[t].dot}`} />{TIER_INFO[t].label}</span><b className="tabular-nums">{rupees(config.royaltyPaise[t])}</b></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Counted when a customer who has paid Kalavix downloads your template. Repeat downloads of the same file and your own downloads don't count.</p>
        </aside>
      </section>

      <SubmitModal open={submitOpen} onClose={() => setSubmitOpen(false)} designs={designs} options={options} />
      <DetailsModal open={detailsOpen} onClose={() => setDetailsOpen(false)} profile={profile} />
    </div>
  );
}

function Stat({ label, value, note, strong, className }: { label: string; value: string; note: string; strong?: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-card border p-4 sm:p-5", strong ? "border-transparent bg-night text-white" : "border-line bg-white", className)}>
      <p className={cn("text-sm font-semibold", strong ? "text-white/70" : "text-muted")}>{label}</p>
      <p className="mt-1 truncate font-display text-xl font-extrabold tabular-nums sm:text-3xl">{value}</p>
      <p className={cn("mt-1 truncate text-xs", strong ? "text-white/70" : "text-muted")} title={note}>{note}</p>
    </div>
  );
}

function TemplateRow({ t }: { t: Tpl }) {
  const router = useRouter();
  const toast = useToast();
  const ask = useConfirm();
  const [busy, setBusy] = useState(false);
  const s = STATUS[t.status] ?? STATUS.ARCHIVED;
  const Icon = s.icon;
  const withdraw = async () => {
    const removing = t.status === "REJECTED";
    if (!(await ask.confirm({ title: removing ? "Remove this design?" : "Withdraw from review?", message: `“${t.title}”`, confirmLabel: removing ? "Remove" : "Withdraw", danger: true }))) return;
    setBusy(true);
    try {
      await api(`/api/creator/templates/${t.id}`, { method: "DELETE" });
      toast.success(t.status === "REJECTED" ? "Template removed" : "Submission withdrawn");
      router.refresh();
    } catch (e) {
      toast.error(e);
      setBusy(false);
    }
  };
  return (
    <li className="flex gap-4 px-5 py-4">
      <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper ring-1 ring-line sm:size-20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbSrc(t)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold">{t.title}</p>
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", s.tone)}><Icon className="size-3.5" />{s.label}</span>
          {t.status === "PUBLISHED" && isTier(t.tier) && <span className="text-xs font-semibold text-muted">{TIER_INFO[t.tier].label}</span>}
        </div>
        {t.status === "PUBLISHED" ? (
          <p className="mt-1 text-sm text-muted"><b className="text-ink">{rupees(t.earnedPaise)}</b> earned · {t.paidDownloads} paid download{t.paidDownloads === 1 ? "" : "s"} · used {t.useCount} times</p>
        ) : t.status === "REJECTED" ? (
          <p className="mt-1 text-sm text-[#C2392F]">{t.reviewNote ?? "Not approved."} Fix the design and submit it again.</p>
        ) : (
          <p className="mt-1 text-sm text-muted">Sent {t.submittedAt ? date(t.submittedAt) : ""}. We'll email you when it's reviewed.</p>
        )}
      </div>
      {(t.status === "PENDING_REVIEW" || t.status === "REJECTED") && (
        <button onClick={withdraw} disabled={busy} className="grid size-10 shrink-0 place-items-center self-center rounded-full text-muted hover:bg-red-50 hover:text-red-700" aria-label={t.status === "REJECTED" ? `Remove ${t.title}` : `Withdraw ${t.title}`}>
          <Trash2 className="size-4.5" />
        </button>
      )}
    </li>
  );
}

function SubmitModal({ open, onClose, designs, options }: { open: boolean; onClose: () => void; designs: DesignRow[]; options: Options }) {
  const router = useRouter();
  const toast = useToast();
  const [designId, setDesignId] = useState<string | null>(null);
  const [f, setF] = useState({ title: "", description: "", categoryId: "", festivalId: "", industryId: "", languageCode: "en", tags: "", original: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const picked = useMemo(() => designs.find((d) => d.id === designId), [designs, designId]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!designId) return;
    setBusy(true);
    setErrors({});
    try {
      await api("/api/creator/templates", {
        method: "POST",
        json: {
          designId, title: f.title, description: f.description, languageCode: f.languageCode, original: f.original,
          categoryId: f.categoryId || null, festivalId: f.festivalId || null, industryId: f.industryId || null,
          tags: f.tags.split(",").map((x) => x.trim()).filter(Boolean),
        },
      });
      toast.success("Sent for review. We'll email you when it's checked.");
      onClose();
      setDesignId(null);
      setF({ title: "", description: "", categoryId: "", festivalId: "", industryId: "", languageCode: "en", tags: "", original: false });
      router.refresh();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={picked ? "Template details" : "Choose a design"} width="max-w-2xl">
      {!picked ? (
        designs.length === 0 ? (
          <div className="p-6 text-center">
            <p className="font-semibold">No designs of your own yet</p>
            <p className="mt-1 text-sm text-muted">Start a design from a blank page in the editor, then come back here to submit it. Designs made from Kalavix templates can't be submitted.</p>
            <Link href="/create" className="mt-4 inline-flex font-semibold text-brand hover:underline">Start a design</Link>
          </div>
        ) : (
          <div className="max-h-[60dvh] overflow-y-auto overscroll-contain p-5">
            <p className="mb-4 text-sm text-muted">Only designs you started from a blank page are shown. We take a copy, so changing the design later won't change the submitted template.</p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {designs.map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => { setDesignId(d.id); setF((x) => ({ ...x, title: x.title || d.title })); }} className="group w-full rounded-xl border border-line p-2 text-left hover:border-brand focus-visible:border-brand">
                    <span className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-paper">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.thumbnailUrl ?? `/api/designs/${d.id}/preview?w=320&v=${new Date(d.updatedAt).getTime()}`} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                    </span>
                    <span className="mt-2 block truncate text-sm font-semibold">{d.title}</span>
                    <span className="block text-xs text-muted">{d.width} × {d.height}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      ) : (
        <form onSubmit={send} className="max-h-[75dvh] space-y-4 overflow-y-auto overscroll-contain p-5" noValidate>
          <button type="button" onClick={() => setDesignId(null)} className="text-sm font-semibold text-brand hover:underline">← Choose another design</button>
          <Field label="Title" hint="What customers will search for, e.g. “Diwali sale poster for sweet shops”" error={errors.title} htmlFor="s-title">
            <Input id="s-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={100} required />
          </Field>
          <Field label="Description (optional)" error={errors.description} htmlFor="s-desc">
            <Textarea id="s-desc" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="s-cat">
              <Select id="s-cat" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
                <option value="">None</option>
                {options.categories.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
            </Field>
            <Field label="Festival" htmlFor="s-fest">
              <Select id="s-fest" value={f.festivalId} onChange={(e) => setF({ ...f, festivalId: e.target.value })}>
                <option value="">None</option>
                {options.festivals.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
            </Field>
            <Field label="Business type" htmlFor="s-ind">
              <Select id="s-ind" value={f.industryId} onChange={(e) => setF({ ...f, industryId: e.target.value })}>
                <option value="">None</option>
                {options.industries.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
            </Field>
            <Field label="Language" htmlFor="s-lang">
              <Select id="s-lang" value={f.languageCode} onChange={(e) => setF({ ...f, languageCode: e.target.value })}>
                {options.languages.map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Search words (optional)" hint="Separate with commas, e.g. sale, sweets, diwali" error={errors.tags} htmlFor="s-tags">
            <Input id="s-tags" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} maxLength={300} />
          </Field>
          <label className="flex items-start gap-3 rounded-xl bg-paper p-4 text-sm">
            <input type="checkbox" checked={f.original} onChange={(e) => setF({ ...f, original: e.target.checked })} className="mt-0.5 size-4 shrink-0 accent-brand" />
            <span>This is my own design. I have the right to use every image, logo and font in it.</span>
          </label>
          {errors.original && <p className="text-sm text-red-600">{errors.original}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy} disabled={!f.original || f.title.trim().length < 3}><Send className="size-4" /> Send for review</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function DetailsModal({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: Profile }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ displayName: profile.displayName, bio: profile.bio, portfolioUrl: profile.portfolioUrl, upiId: profile.upiId });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await api("/api/creator", { method: "PATCH", json: f });
      toast.success("Details saved");
      onClose();
      router.refresh();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Creator and payout details">
      <form onSubmit={save} className="space-y-4 p-5" noValidate>
        <Field label="Creator name" error={errors.displayName} htmlFor="d-name"><Input id="d-name" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} maxLength={60} /></Field>
        <Field label="Portfolio link" error={errors.portfolioUrl} htmlFor="d-link"><Input id="d-link" type="url" value={f.portfolioUrl} onChange={(e) => setF({ ...f, portfolioUrl: e.target.value })} placeholder="https://" maxLength={300} /></Field>
        <Field label="About you" error={errors.bio} htmlFor="d-bio"><Textarea id="d-bio" rows={2} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={300} /></Field>
        <Field label="UPI ID for payouts" hint="Double-check it: payouts go to this ID" error={errors.upiId} htmlFor="d-upi">
          <Input id="d-upi" value={f.upiId} onChange={(e) => setF({ ...f, upiId: e.target.value })} autoCapitalize="none" spellCheck={false} maxLength={120} />
        </Field>
        <p className="text-sm text-muted">PAN on file: <b className="font-mono text-ink">{profile.pan}</b>. To change it, contact support.</p>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>Save details</Button>
        </div>
      </form>
    </Modal>
  );
}
