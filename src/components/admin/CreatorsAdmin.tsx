"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { Button } from "@/components/ui/Button";
import { Input, Toggle } from "@/components/ui/Field";
import { Pager, SearchBox, usePaged } from "@/components/ui/Paged";
import { Panel, StatusPill, dateIN } from "@/components/admin/ui";
import { rupees, type CreatorConfig } from "@/lib/creator-rules";
import { TIERS, TIER_INFO } from "@/lib/tiers";

type Creator = {
  id: string; displayName: string; bio: string | null; portfolioUrl: string | null; upiId: string; pan: string; status: string; reviewNote: string | null; createdAt: string; approvedAt: string | null;
  user: { email: string; name: string; createdAt: string };
  balance: { heldPaise: number; availablePaise: number; paidPaise: number; downloads: number };
  liveTemplates: number;
  sameAs: { name: string; what: string }[];
};
const TABS = [
  { key: "PENDING", label: "Applications" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Paused" },
] as const;

export function CreatorsAdmin() {
  const toast = useToast();
  const ask = useConfirm();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("PENDING");
  const [items, setItems] = useState<Creator[] | null>(null);
  const [config, setConfig] = useState<CreatorConfig | null>(null);

  const load = useCallback(async () => {
    setItems(null);
    try {
      const r = await api<{ items: Creator[]; config: CreatorConfig }>(`/api/admin/creators?status=${tab}`);
      setItems(r.items);
      setConfig((c) => c ?? r.config);
    } catch (e) {
      toast.error(e);
      setItems([]);
    }
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [load]);

  const list = usePaged(items ?? [], (c) => `${c.displayName} ${c.user.name} ${c.user.email} ${c.upiId} ${c.pan}`, 10);

  const decide = async (c: Creator, status: string) => {
    let reviewNote: string | undefined;
    if (status === "REJECTED" || status === "SUSPENDED") {
      const rejecting = status === "REJECTED";
      const r = await ask.text({
        title: rejecting ? `Reject ${c.displayName}?` : `Pause ${c.displayName}?`,
        message: "They will see this reason.",
        label: "Reason",
        required: rejecting,
        confirmLabel: rejecting ? "Reject" : "Pause",
        danger: true,
      });
      if (r === null) return;
      reviewNote = r;
    }
    try {
      await api("/api/admin/creators", { method: "PATCH", json: { id: c.id, status, reviewNote } });
      toast.success(status === "APPROVED" ? `${c.displayName} approved` : status === "REJECTED" ? "Application rejected" : status === "SUSPENDED" ? "Creator paused" : "Saved");
      load();
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-4">
        <div role="tablist" aria-label="Creator status" className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-line scrollbar-none sm:w-max">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors", tab === t.key ? "bg-ink text-white" : "text-muted hover:text-ink")}>
              {t.label}
            </button>
          ))}
        </div>

        {!!items?.length && <SearchBox value={list.q} onChange={list.setQ} label="Search name, email, UPI ID or PAN" className="sm:w-80" />}

        {items === null ? (
          <div className="skeleton h-40 rounded-2xl" />
        ) : items.length === 0 ? (
          <Panel><p className="py-6 text-center text-sm text-muted">{tab === "PENDING" ? "No applications waiting." : "Nobody here yet."}</p></Panel>
        ) : list.total === 0 ? (
          <Panel><p className="py-6 text-center text-sm text-muted">Nothing found. Try another word.</p></Panel>
        ) : (
          list.shown.map((c) => (
            <Panel key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold">{c.displayName}</h2>
                    <StatusPill status={c.status} />
                  </div>
                  <p className="text-sm text-muted">{c.user.name} · {c.user.email} · member since {dateIN(c.user.createdAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.status !== "APPROVED" && <Button size="sm" onClick={() => decide(c, "APPROVED")}>{c.status === "SUSPENDED" ? "Reactivate" : "Approve"}</Button>}
                  {c.status === "PENDING" && <Button size="sm" variant="outline" onClick={() => decide(c, "REJECTED")}>Reject</Button>}
                  {c.status === "APPROVED" && <Button size="sm" variant="outline" onClick={() => decide(c, "SUSPENDED")}>Pause</Button>}
                </div>
              </div>
              {c.sameAs.length > 0 && (
                <p className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200" role="alert">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span><b>Check before approving:</b> {c.sameAs.map((s) => `same ${s.what} as ${s.name}`).join("; ")}.</span>
                </p>
              )}
              {c.bio && <p className="mt-3 text-sm">{c.bio}</p>}
              <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <Row k="UPI ID" v={<span className="font-mono">{c.upiId}</span>} />
                <Row k="PAN" v={<span className="font-mono">{c.pan}</span>} />
                <Row k="Portfolio" v={c.portfolioUrl ? <a href={c.portfolioUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">Open <ExternalLink className="size-3.5" /></a> : "—"} />
                <Row k="Applied" v={dateIN(c.createdAt)} />
                {c.status !== "PENDING" && <Row k="Live templates" v={String(c.liveTemplates)} />}
                {c.status !== "PENDING" && <Row k="Earned" v={`${rupees(c.balance.heldPaise + c.balance.availablePaise + c.balance.paidPaise)} · ${c.balance.downloads} downloads`} />}
                {c.reviewNote && <Row k="Note" v={c.reviewNote} />}
              </dl>
            </Panel>
          ))
        )}
        <Pager {...list.pager} />
      </div>

      {config && <ConfigPanel config={config} onSaved={setConfig} />}
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex min-w-0 justify-between gap-3 border-b border-line/70 py-1.5 sm:block sm:border-0 sm:py-0">
      <dt className="text-muted">{k}</dt>
      <dd className="min-w-0 break-all text-right font-semibold sm:mt-0.5 sm:text-left">{v}</dd>
    </div>
  );
}

/** Rupee inputs are edited as text so "0.3" can be typed; saved as paise. */
function ConfigPanel({ config, onSaved }: { config: CreatorConfig; onSaved: (c: CreatorConfig) => void }) {
  const toast = useToast();
  const toRs = (p: number) => String(p / 100);
  const [f, setF] = useState({
    enabled: config.enabled,
    share: String(config.sharePercent),
    holdDays: String(config.holdDays),
    min: toRs(config.minPayoutPaise),
    royalty: Object.fromEntries(TIERS.map((t) => [t, toRs(config.royaltyPaise[t])])) as Record<(typeof TIERS)[number], string>,
  });
  const [busy, setBusy] = useState(false);
  const paise = (s: string) => Math.round(Number(s) * 100);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: CreatorConfig = {
      enabled: f.enabled,
      sharePercent: Number(f.share),
      holdDays: Number(f.holdDays),
      minPayoutPaise: paise(f.min),
      royaltyPaise: Object.fromEntries(TIERS.map((t) => [t, paise(f.royalty[t])])) as CreatorConfig["royaltyPaise"],
    };
    if ([next.sharePercent, next.holdDays, next.minPayoutPaise, ...Object.values(next.royaltyPaise)].some((v) => !Number.isFinite(v) || v < 0)) return toast.info("Enter numbers only.");
    if (next.sharePercent < 1 || next.sharePercent > 100) return toast.info("The share must be between 1 and 100.");
    setBusy(true);
    try {
      const r = await api<{ config: CreatorConfig }>("/api/admin/creators", { method: "PUT", json: next });
      onSaved(r.config);
      toast.success("Creator settings saved");
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Creator settings">
      <form onSubmit={save} className="space-y-4">
        <Toggle checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="Accept applications and submissions" />
        <fieldset>
          <legend className="text-sm font-semibold">Most a creator earns per paid download (₹)</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {TIERS.map((t) => (
              <label key={t} className="text-xs font-semibold text-muted">
                {TIER_INFO[t].label}
                <Input inputMode="decimal" value={f.royalty[t]} onChange={(e) => setF({ ...f, royalty: { ...f.royalty, [t]: e.target.value } })} className="mt-1" />
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs font-semibold text-muted">
          Never more than this share of what the customer paid (%)
          <Input inputMode="numeric" value={f.share} onChange={(e) => setF({ ...f, share: e.target.value })} className="mt-1" />
        </label>
        <p className="text-xs text-muted">Example: on a ₹999 plan with 4,000 credits, 1 credit is worth ₹0.25. At {f.share || "…"}% the creator gets at most ₹{((25 * (Number(f.share) || 0)) / 100 / 100).toFixed(2)} for a 1-credit download. A customer counts once per template. Changes apply to new downloads only.</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-muted">Hold (days)<Input inputMode="numeric" value={f.holdDays} onChange={(e) => setF({ ...f, holdDays: e.target.value })} className="mt-1" /></label>
          <label className="text-xs font-semibold text-muted">Minimum payout (₹)<Input inputMode="decimal" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} className="mt-1" /></label>
        </div>
        <Button type="submit" loading={busy} className="w-full">Save settings</Button>
      </form>
    </Panel>
  );
}
