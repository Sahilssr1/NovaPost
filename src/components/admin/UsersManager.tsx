"use client";
import { useCallback, useEffect, useState } from "react";
import { Crown, Search } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { StatusPill, dateIN } from "./ui";

type Row = {
  id: string; email: string; name: string; role: "USER" | "EDITOR" | "ADMIN"; status: "ACTIVE" | "SUSPENDED"; createdAt: string; lastLoginAt: string | null;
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
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-line bg-paper/60 text-left text-xs font-bold uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3 text-right">Designs</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Last login</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!data &&
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={7} className="px-4 py-4">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-ink/5" />
                  </td>
                </tr>
              ))}
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  No users match “{query}”.
                </td>
              </tr>
            )}
            {data?.items.map((u) => {
              const sub = u.subscriptions[0];
              const me = u.id === meId;
              return (
                <tr key={u.id} className={u.status === "SUSPENDED" ? "bg-coral-soft/30" : ""}>
                  <td className="px-4 py-3">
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
                  <td className="px-4 py-3">
                    {sub ? (
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Crown className="size-3.5 text-[#B7791F]" /> {sub.plan.name}
                        <span className="text-xs font-normal text-muted">· till {dateIN(sub.currentPeriodEnd)}</span>
                      </span>
                    ) : (
                      <span className="text-muted">Free</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{u._count.designs}</td>
                  <td className="px-4 py-3 text-muted">{dateIN(u.createdAt)}</td>
                  <td className="px-4 py-3 text-muted">{dateIN(u.lastLoginAt)}</td>
                  <td className="px-4 py-3">
                    <Select
                      aria-label={`Role for ${u.name}`}
                      value={u.role}
                      disabled={me || busy === u.id}
                      onChange={(e) => update(u, { role: e.target.value as Row["role"] })}
                      className="!h-9 w-[118px] !text-sm"
                    >
                      <option value="USER">User</option>
                      <option value="EDITOR">Editor</option>
                      <option value="ADMIN">Admin</option>
                    </Select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button onClick={() => setGrantFor(u)} className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-bold hover:bg-paper">
                        Give plan
                      </button>
                      {!me && (
                        <button
                          disabled={busy === u.id}
                          onClick={() => update(u, { status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${u.status === "ACTIVE" ? "text-[#C2392F] hover:bg-coral-soft" : "text-[#0F6B4F] hover:bg-mint-soft"}`}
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
