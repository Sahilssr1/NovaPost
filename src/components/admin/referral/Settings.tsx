"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Input, Select, Toggle } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { Panel } from "@/components/admin/ui";
import { referralConfigSchema, type Level, type Milestone, type ReferralConfig } from "@/lib/referral/rules";

type Plan = { code: string; name: string };
type Data = { config: ReferralConfig; plans: Plan[] };

/** A number box that lets people clear it while typing. `scale` 100 shows paise as rupees and basis points as percent. */
function Num({ value, onChange, scale = 1, label, unit, className = "w-28" }: { value: number; onChange: (n: number) => void; scale?: number; label: string; unit?: string; className?: string }) {
  const [text, setText] = useState(String(value / scale));
  return <span className="inline-flex items-center gap-2"><Input aria-label={label} inputMode="decimal" value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.trim() === "" ? NaN : Math.round(Number(e.target.value.replace(",", ".")) * scale)); }} className={className} />{unit && <span className="text-sm text-muted">{unit}</span>}</span>;
}
const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-3 first:border-0 first:pt-0">
    <div className="min-w-0 max-w-xl flex-1 basis-64"><p className="text-sm font-semibold">{label}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
    {children}
  </div>
);
const newId = () => `x${Date.now().toString(36)}`;

export function ReferralSettings() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null), [c, setC] = useState<ReferralConfig | null>(null);
  const [errors, setErrors] = useState<string[]>([]), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => { api<Data>("/api/admin/referrals/config").then((d) => { setData(d); setC(d.config); }, () => setFailed(true)); }, []);
  if (failed) return <Panel><p className="py-6 text-center text-muted">The settings couldn&apos;t be loaded. Reload the page.</p></Panel>;
  if (!data || !c) return <div className="h-64 animate-pulse rounded-2xl bg-ink/5" />;
  const put = <K extends keyof ReferralConfig>(k: K, v: Partial<ReferralConfig[K]>) => setC({ ...c, [k]: { ...(c[k] as object), ...v } });
  const save = async () => {
    const ok = referralConfigSchema.safeParse(c);
    if (!ok.success) return setErrors([...new Set(ok.error.issues.map((i) => (i.code === "custom" ? i.message : `Please check this value: ${i.path.map((p) => (typeof p === "number" ? `row ${p + 1}` : String(p).replace(/([A-Z])/g, " $1").replace(/Paise|Bps/g, "").toLowerCase())).join(", ")}.`)))]);
    setErrors([]);
    setBusy(true);
    try {
      const r = await api<{ config: ReferralConfig }>("/api/admin/referrals/config", { method: "PUT", json: ok.data });
      setData({ ...data, config: r.config });
      toast.success("Settings saved");
    } catch (e) {
      setErrors([(e as ApiError).message]);
    }
    setBusy(false);
  };
  const plan = (value: string, on: (v: string) => void, label: string) => <Select aria-label={label} value={value} onChange={(e) => on(e.target.value)} className="!w-auto">{data.plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select>;
  const ms = (i: number, v: Partial<Milestone>) => put("refer", { milestones: c.refer.milestones.map((m, n) => (n === i ? { ...m, ...v } : m)) });
  const lv = (i: number, v: Partial<Level>) => put("affiliate", { levels: c.affiliate.levels.map((l, n) => (n === i ? { ...l, ...v } : l)) });
  const bin = (label: string, on: () => void) => <button type="button" aria-label={label} onClick={on} className="rounded-lg p-2 text-muted hover:bg-coral-soft hover:text-[#C2392F]"><Trash2 className="size-4" /></button>;
  const cell = "[&_td]:py-1.5 [&_td]:pr-3 [&_th]:pb-1 [&_th]:pr-3 [&_th]:text-left [&_th]:text-xs [&_th]:text-muted";
  const dirty = JSON.stringify(c) !== JSON.stringify(data.config);
  return (
    <div className="space-y-4">
      <Panel title="Refer & Earn">
        <Row label="Programme is on" hint="Off: links stop counting. Rewards already given stay."><Toggle checked={c.refer.enabled} onChange={(enabled) => put("refer", { enabled })} label={c.refer.enabled ? "On" : "Off"} /></Row>
        <Row label="Reward for the person who invites"><Num label="Credits for the inviter" value={c.refer.referrerCredits} onChange={(referrerCredits) => put("refer", { referrerCredits })} unit="credits" /></Row>
        <Row label="Reward for the friend"><Num label="Credits for the friend" value={c.refer.friendCredits} onChange={(friendCredits) => put("refer", { friendCredits })} unit="credits" /></Row>
        <Row label="Smallest first payment that counts" hint="For example 99 means that a ₹19 credit pack isn't enough."><Num label="Smallest payment in rupees" value={c.refer.minPaymentPaise} scale={100} onChange={(minPaymentPaise) => put("refer", { minPaymentPaise })} unit="₹" /></Row>
        <Row label="Reward credits run out after" hint="0 = never. Only for rewards given from now on."><Num label="Days until reward credits expire" value={c.refer.creditExpiryDays} onChange={(creditExpiryDays) => put("refer", { creditExpiryDays })} unit="days" /></Row>
        <Row label="Plan given as “Premium days”">{plan(c.refer.premiumPlan, (premiumPlan) => put("refer", { premiumPlan }), "Plan for Premium days")}</Row>
        <Row label="People can swap credits for plan days" hint="Shows a button on the Refer & Earn page.">
          <div className="flex flex-wrap items-center gap-2"><Toggle checked={c.refer.pass.enabled} onChange={(enabled) => put("refer", { pass: { ...c.refer.pass, enabled } })} label={c.refer.pass.enabled ? "On" : "Off"} />{c.refer.pass.enabled && <><Num className="w-20" label="Credits to pay" value={c.refer.pass.credits} onChange={(credits) => put("refer", { pass: { ...c.refer.pass, credits } })} unit="credits for" /><Num className="w-16" label="Days" value={c.refer.pass.days} onChange={(days) => put("refer", { pass: { ...c.refer.pass, days } })} unit="days of" />{plan(c.refer.pass.planCode, (planCode) => put("refer", { pass: { ...c.refer.pass, planCode } }), "Plan to swap for")}</>}</div>
        </Row>
      </Panel>

      <Panel title="Milestones" action={<Button size="sm" variant="outline" onClick={() => put("refer", { milestones: [...c.refer.milestones, { id: newId(), count: (c.refer.milestones.at(-1)?.count ?? 0) + 50, credits: 0, premiumDays: 0, ambassador: false, included: false }] })}><Plus className="size-4" /> Add</Button>}>
        <p className="mb-3 text-sm text-muted">Each is given once per person. “Normal reward” means the credits are the usual ones for that referral, not extra.</p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Milestones"><table className={`min-w-[640px] text-sm ${cell}`}><thead><tr><th>Successful referrals</th><th>Credits</th><th>Normal reward</th><th>Plan days</th><th>Ambassador</th><th /></tr></thead><tbody>
          {c.refer.milestones.map((m, i) => <tr key={m.id}><td><Num className="w-24" label={`Milestone ${i + 1}: referrals`} value={m.count} onChange={(count) => ms(i, { count })} /></td><td><Num className="w-24" label={`Milestone ${i + 1}: credits`} value={m.credits} onChange={(credits) => ms(i, { credits })} /></td><td><Toggle checked={m.included} onChange={(included) => ms(i, { included })} label={<span className="sr-only">Milestone {i + 1}: normal reward</span>} /></td><td><Num className="w-24" label={`Milestone ${i + 1}: plan days`} value={m.premiumDays} onChange={(premiumDays) => ms(i, { premiumDays })} /></td><td><Toggle checked={m.ambassador} onChange={(ambassador) => ms(i, { ambassador })} label={<span className="sr-only">Milestone {i + 1}: ambassador</span>} /></td><td>{bin(`Delete milestone ${i + 1}`, () => put("refer", { milestones: c.refer.milestones.filter((_, n) => n !== i) }))}</td></tr>)}
        </tbody></table></div>
      </Panel>

      <Panel title="Affiliate levels" action={<Button size="sm" variant="outline" onClick={() => put("affiliate", { levels: [...c.affiliate.levels, { id: newId(), name: "New level", from: (c.affiliate.levels.at(-1)?.from ?? 0) + 100, rateBps: c.affiliate.levels.at(-1)?.rateBps ?? 1500 }] })}><Plus className="size-4" /> Add</Button>}>
        <div className="mb-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Affiliate levels"><table className={`min-w-[480px] text-sm ${cell}`}><thead><tr><th>Name</th><th>From sale number</th><th>Commission</th><th /></tr></thead><tbody>
          {c.affiliate.levels.map((l, i) => <tr key={l.id}><td><Input aria-label={`Level ${i + 1}: name`} value={l.name} onChange={(e) => lv(i, { name: e.target.value })} className="w-40" maxLength={24} /></td><td><Num label={`Level ${i + 1}: from sale`} value={l.from} onChange={(from) => lv(i, { from })} /></td><td><Num className="w-20" label={`Level ${i + 1}: percent`} value={l.rateBps} scale={100} onChange={(rateBps) => lv(i, { rateBps })} unit="%" /></td><td>{c.affiliate.levels.length > 1 && bin(`Delete level ${i + 1}`, () => put("affiliate", { levels: c.affiliate.levels.filter((_, n) => n !== i) }))}</td></tr>)}
        </tbody></table></div>
        <Row label="A new level counts for" hint="“All sales” also pays the difference for earlier sales. Partners see this rule."><Select aria-label="A new level counts for" value={c.affiliate.levelPolicy} onChange={(e) => put("affiliate", { levelPolicy: e.target.value as "ALL" })} className="!w-auto"><option value="FUTURE">New sales only</option><option value="ALL">All sales, earlier ones too</option></Select></Row>
        <Row label="New affiliate applications"><Toggle checked={c.affiliate.open} onChange={(open) => put("affiliate", { open })} label="Open" /></Row>
      </Panel>

      <Panel title="Ambassadors">
        <Row label="Normal commission" hint="You can give each ambassador an own rate in “Ambassadors”."><Num className="w-20" label="Ambassador percent" value={c.ambassador.rateBps} scale={100} onChange={(rateBps) => put("ambassador", { rateBps })} unit="%" /></Row>
        <Row label="New ambassador applications"><Toggle checked={c.ambassador.open} onChange={(open) => put("ambassador", { open })} label="Open" /></Row>
        <Row label="Only invited people may apply" hint="People who reached the ambassador milestone, or enough customers as an affiliate."><Toggle checked={c.ambassador.eligibleOnly} onChange={(eligibleOnly) => put("ambassador", { eligibleOnly })} label={c.ambassador.eligibleOnly ? "On" : "Off"} /></Row>
        <Row label="Affiliate customers that invite someone to apply"><Num label="Affiliate customers" value={c.ambassador.eligibleSales} onChange={(eligibleSales) => put("ambassador", { eligibleSales })} /></Row>
      </Panel>

      <Panel title="Commission and withdrawals">
        <Row label="Work out commission without 18% GST" hint="Your prices include GST, which goes to the tax office. Off: commission on the full price."><Toggle checked={c.commission.exGst} onChange={(exGst) => put("commission", { exGst })} label="Without GST" /></Row>
        <Row label="Commission for later plan payments" hint="0 = only the first plan a customer buys. 12 = every plan they buy within a year of joining."><Num label="Months of renewals" value={c.commission.renewalMonths} onChange={(renewalMonths) => put("commission", { renewalMonths })} unit="months" /></Row>
        <Row label="Waiting time before approval" hint="Protects you when a customer asks for a refund."><Num label="Waiting days" value={c.commission.holdDays} onChange={(holdDays) => put("commission", { holdDays })} unit="days" /></Row>
        <Row label="Approve by itself after the waiting time" hint="Off: you approve each commission in “Commission”."><Toggle checked={c.commission.autoApprove} onChange={(autoApprove) => put("commission", { autoApprove })} label={c.commission.autoApprove ? "On" : "Off"} /></Row>
        <Row label="Smallest withdrawal"><Num label="Smallest withdrawal in rupees" value={c.payout.minPaise} scale={100} onChange={(minPaise) => put("payout", { minPaise })} unit="₹" /></Row>
        <Row label="Withdrawals are open"><Toggle checked={c.payout.open} onChange={(open) => put("payout", { open })} label="Open" /></Row>
      </Panel>

      <Panel title="Refunds and protection">
        <Row label="After a refund: reward credits"><Select aria-label="Reward credits after a refund" value={c.reversal.credits} onChange={(e) => put("reversal", { credits: e.target.value as "KEEP" })} className="!w-auto"><option value="TAKE_BACK">Take back unused ones</option><option value="KEEP">Let people keep them</option></Select></Row>
        <Row label="After a refund: milestones" hint="When the number of successful referrals falls below the milestone."><Select aria-label="Milestones after a refund" value={c.reversal.milestones} onChange={(e) => put("reversal", { milestones: e.target.value as "KEEP" })} className="!w-auto"><option value="TAKE_BACK">Take back</option><option value="KEEP">Let people keep them</option></Select></Row>
        <Row label="When you cancel a paid plan without a refund"><Select aria-label="After a cancelled plan" value={c.reversal.onAdminCancel} onChange={(e) => put("reversal", { onAdminCancel: e.target.value as "KEEP" })} className="!w-auto"><option value="REVERSE">Take rewards and commission back</option><option value="KEEP">Leave them</option></Select></Row>
        <Row label="An opened link is remembered for" hint="At most 30 days. The last link opened counts."><Num label="Days a link is remembered" value={c.attributionDays} onChange={(attributionDays) => setC({ ...c, attributionDays })} unit="days" /></Row>
        <Row label="Check by hand when one link brings more than"><Num label="Sign-ups a day" value={c.fraud.dailySignupsPerCode} onChange={(dailySignupsPerCode) => put("fraud", { dailySignupsPerCode })} unit="sign-ups a day" /></Row>
      </Panel>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-lg">
        <div className="min-w-0 flex-1 text-sm">{errors.length ? <ul role="alert" className="font-medium text-red-600">{errors.map((e) => <li key={e}>{e}</li>)}</ul> : <span className="text-muted">{dirty ? "You have changes that aren't saved." : "All changes are saved."}</span>}</div>
        <Button onClick={save} loading={busy} disabled={!dirty}>Save settings</Button>
      </div>
    </div>
  );
}
