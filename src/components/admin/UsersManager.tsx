"use client";
import { useCallback, useEffect, useState } from "react";
import { Coins, Crown, Search } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { StatusPill, dateIN } from "./ui";

type Row = {
  id: string; email: string; name: string; role: "USER" | "EDITOR" | "ADMIN"; status: "ACTIVE" | "SUSPENDED"; createdAt: string; lastLoginAt: string | null; credits: number; planCredits: number; creditsInitialised: boolean;
  _count: { designs: number; downloads: number };
  subscriptions: { id: string; currentPeriodEnd: string; plan: { name: string; code: string } }[];
};
type Resp = { total: number; page: number; pages: number; items: Row[] };

export function UsersManager({ meId, plans }: { meId: string; plans: { code: string; name: string }[] }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Resp | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [grantFor, setGrantFor] = useState<Row | null>(null);
  const [creditsFor, setCreditsFor] = useState<Row | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Resp>(`/api/admin/users?page=${page}${query ? `&q=${encodeURIComponent(query)}` : ""}`));
    } catch (e) {
      toast.error(e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, query]);
  useEffect(() => void load(), [load]);

  // search as you type, after a short pause
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setQuery(q.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  async function update(u: Row, patch: Partial<Pick<Row, "role" | "status">>) {
    setBusy(u.id);
    try {
      await api(`/api/admin/users/${u.id}`, { method: "PATCH", json: patch });
      toast.success(patch.status ? (patch.status === "SUSPENDED" ? `${u.name} is suspended` : `${u.name} is active again`) : `${u.name} is now ${patch.role?.toLowerCase()}`);
      await load();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <span className="sr-only">Search users</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className="pl-10" />
        </label>
        <p className="text-sm text-muted">{data ? `${data.total.toLocaleString("en-IN")} users` : "Loading…"}</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
        <table className="w-full min-w-[960px] text-sm">
          <thead className="border-b border-line bg-paper/60 text-left text-xs font-bold uppercase tracking-wide text-muted">
            <tr>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4">User</th>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4">Plan</th>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4 text-right">Credits</th>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4 text-right">Designs</th>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4">Joined</th>
              <th className="whitespace-nowrap px-2.5 py-3 first:pl-4 last:pr-4">Last login</th>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4">Role</th>
              <th className="px-2.5 py-3 first:pl-4 last:pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!data &&
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={8} className="px-4 py-4">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-ink/5" />
                  </td>
                </tr>
              ))}
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted">
                  No users match “{query}”.
                </td>
              </tr>
            )}
            {data?.items.map((u) => {
              const sub = u.subscriptions[0];
              const me = u.id === meId;
              return (
                <tr key={u.id} className={u.status === "SUSPENDED" ? "bg-coral-soft/30" : ""}>
                  <td className="px-2.5 py-3 first:pl-4 last:pr-4">
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand">{u.name.slice(0, 1).toUpperCase()}</span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {u.name} {me && <span className="text-xs font-normal text-muted">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-muted">{u.email}</p>
                      </div>
                      {u.status === "SUSPENDED" && <StatusPill status="SUSPENDED" />}
                    </div>
                  </td>
                  <td className="px-2.5 py-3 first:pl-4 last:pr-4">
                    {sub ? (
                      <span className="whitespace-nowrap font-semibold">
                        <span className="flex items-center gap-1"><Crown className="size-3.5 text-[#B7791F]" /> {sub.plan.name}</span>
                        <span className="text-xs font-normal text-muted">till {dateIN(sub.currentPeriodEnd)}</span>
                      </span>
                    ) : (
                      <span className="text-muted">Free</span>
                    )}
                  </td>
                  <td className="px-2.5 py-3 first:pl-4 last:pr-4 text-right">
                    <button onClick={() => setCreditsFor(u)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold tabular-nums text-[#8A5A00] hover:bg-sun-soft" title="View or change credits">
                      <Coins className="size-3.5" /> {u.creditsInitialised ? u.credits + u.planCredits : "–"}
                    </button>
                  </td>
                  <td className="px-2.5 py-3 first:pl-4 last:pr-4 text-right tabular-nums">{u._count.designs}</td>
                  <td className="whitespace-nowrap px-2.5 py-3 first:pl-4 last:pr-4 text-muted">{dateIN(u.createdAt)}</td>
                  <td className="whitespace-nowrap px-2.5 py-3 first:pl-4 last:pr-4 text-muted">{dateIN(u.lastLoginAt)}</td>
                  <td className="px-2.5 py-3 first:pl-4 last:pr-4">
                    <Select
                      aria-label={`Role for ${u.name}`}
                      value={u.role}
                      disabled={me || busy === u.id}
                      onChange={(e) => update(u, { role: e.target.value as Row["role"] })}
                      className="!h-9 !w-[92px] !pl-2.5 !pr-1 !text-sm"
                    >
                      <option value="USER">User</option>
                      <option value="EDITOR">Editor</option>
                      <option value="ADMIN">Admin</option>
                    </Select>
                  </td>
                  <td className="px-2.5 py-3 first:pl-4 last:pr-4">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setGrantFor(u)} className="whitespace-nowrap rounded-lg border border-line px-2.5 py-1.5 text-xs font-bold hover:bg-paper">
                        Give plan
                      </button>
                      {!me && (
                        <button
                          disabled={busy === u.id}
                          onClick={() => update(u, { status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })}
                          className={`rounded-lg px-2 py-1.5 text-xs font-bold ${u.status === "ACTIVE" ? "text-[#C2392F] hover:bg-coral-soft" : "text-[#0F6B4F] hover:bg-mint-soft"}`}
                        >
                          {u.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm">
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

      <GrantModal user={grantFor} plans={plans} onClose={() => setGrantFor(null)} onDone={load} />
      <CreditsModal user={creditsFor} onClose={() => setCreditsFor(null)} onDone={load} />
    </>
  );
}

function GrantModal({ user, plans, onClose, onDone }: { user: Row | null; plans: { code: string; name: string }[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const paid = plans.filter((p) => p.code !== "FREE");
  const [plan, setPlan] = useState(paid[0]?.code ?? "");
  const [days, setDays] = useState(30);
  const [saving, setSaving] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await api("/api/admin/subscriptions", { method: "POST", json: { action: "grant", userId: user.id, planCode: plan, days } });
      toast.success(`${user.name} now has ${paid.find((p) => p.code === plan)?.name} for ${days} days`);
      onClose();
      onDone();
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal open={!!user} onClose={onClose} title={`Give ${user?.name ?? ""} a plan`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">For offline payments, partners or support. Their current plan (if any) is replaced. No payment is taken.</p>
        <Field label="Plan" htmlFor="grant-plan">
          <Select id="grant-plan" value={plan} onChange={(e) => setPlan(e.target.value)}>
            {paid.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="For how many days" htmlFor="grant-days">
          <div className="flex flex-wrap gap-2">
            {[30, 90, 365].map((d) => (
              <button key={d} type="button" onClick={() => setDays(d)} className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${days === d ? "border-brand bg-brand-soft text-brand" : "border-line"}`}>
                {d === 365 ? "1 year" : `${d} days`}
              </button>
            ))}
            <Input id="grant-days" type="number" min={1} max={3660} value={days} onChange={(e) => setDays(Number(e.target.value) || 1)} className="!h-9 w-24" />
          </div>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-paper">
            Cancel
          </button>
          <button disabled={saving || !plan} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-50">
            {saving ? "Saving…" : "Give plan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

type Txn = { id: string; delta: number; reason: string; note: string | null; balance: number; createdAt: string };
type WalletResp = { wallet: { credits: number; planCredits: number; total: number; planName: string; monthlyCredits: number }; history: Txn[] };

function CreditsModal({ user, onClose, onDone }: { user: Row | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [data, setData] = useState<WalletResp | null>(null);
  const [amount, setAmount] = useState("10");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setData(null);
    setAmount("10");
    setNote("");
    api<WalletResp>(`/api/admin/users/${user.id}/credits`).then(setData).catch((e) => toast.error(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function apply(sign: 1 | -1) {
    if (!user) return;
    const n = Math.round(Number(amount));
    if (!n || n < 0) return toast.error("Enter how many credits");
    if (note.trim().length < 2) return toast.error("Add a short reason (the user sees it)");
    setSaving(true);
    try {
      await api(`/api/admin/users/${user.id}/credits`, { method: "POST", json: { delta: sign * n, note: note.trim() } });
      toast.success(`${sign > 0 ? "Added" : "Removed"} ${n} credits ${sign > 0 ? "to" : "from"} ${user.name}`);
      setData(await api<WalletResp>(`/api/admin/users/${user.id}/credits`));
      setNote("");
      onDone();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={!!user} onClose={onClose} title={`${user?.name ?? ""}: credits`}>
      {!data ? (
        <div className="h-40 animate-pulse rounded-2xl bg-ink/5" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-sun-soft p-3"><p className="text-xs text-[#8A5A00]">Total</p><p className="font-display text-2xl font-bold tabular-nums">{data.wallet.total}</p></div>
            <div className="rounded-xl bg-paper p-3"><p className="text-xs text-muted">Own credits</p><p className="font-display text-2xl font-bold tabular-nums">{data.wallet.credits}</p></div>
            <div className="rounded-xl bg-paper p-3"><p className="text-xs text-muted">{data.wallet.planName} plan</p><p className="font-display text-2xl font-bold tabular-nums">{data.wallet.planCredits}</p></div>
          </div>
          <div className="grid grid-cols-[110px_1fr] gap-2">
            <Field label="Credits" htmlFor="cr-amount">
              <Input id="cr-amount" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Reason (shown to the user)" htmlFor="cr-note">
              <Input id="cr-note" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Diwali offer / refund for failed download" />
            </Field>
          </div>
          <div className="flex gap-2">
            <button disabled={saving} onClick={() => apply(1)} className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep disabled:opacity-50">Add credits</button>
            <button disabled={saving} onClick={() => apply(-1)} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-[#C2392F] hover:bg-coral-soft disabled:opacity-50">Remove</button>
          </div>
          <p className="text-xs text-muted">Changes go to the user&apos;s own credits (they never expire). Removing can&apos;t take them below 0.</p>
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">Recent activity</p>
            {data.history.length === 0 ? (
              <p className="text-sm text-muted">Nothing yet.</p>
            ) : (
              <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line text-sm">
                {data.history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{h.note || h.reason}</span>
                      <span className="text-xs text-muted">{dateIN(h.createdAt)}</span>
                    </span>
                    <span className={`shrink-0 font-bold tabular-nums ${h.delta > 0 ? "text-[#0F6B4F]" : "text-[#C2392F]"}`}>{h.delta > 0 ? "+" : ""}{h.delta}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
