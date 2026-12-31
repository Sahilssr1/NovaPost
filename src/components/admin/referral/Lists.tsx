"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { dateIN, dateTimeIN } from "@/components/admin/ui";
import { percent } from "@/lib/referral/rules";
import type { AuditRow, CommissionRow, ReferralRow, ReversalRow, UserRow } from "@/lib/referral/admin";
import { Act, ListView, PARTNER_FILTER, PROGRAM_FILTER, Status, Who, rs, statuses, useStep, word, type Json } from "./kit";

const nf = (n: number) => n.toLocaleString("en-IN");

export function PeopleView() {
  const ask = useConfirm(), { run } = useStep();
  const [edit, setEdit] = useState<{ row: Json<UserRow>; reload: () => void } | null>(null);
  const pause = async (r: Json<UserRow>, reload: () => void) => {
    const on = r.status !== "ACTIVE";
    const note = await ask.text({ title: on ? `Switch ${r.code} on again?` : `Pause the link ${r.code}?`, message: on ? "New sign-ups with this link count again." : "Nobody can join with this link while it is paused. Earlier invites stay. The person sees your reason.", label: "Reason", required: true, confirmLabel: on ? "Switch on" : "Pause link", danger: !on });
    if (note) await run({ do: "code", id: r.id, active: on, note }, on ? "Link is on" : "Link is paused", reload);
  };
  return (
    <>
      <ListView<UserRow> view="users" title="People and their links" search="Search name, email or code" empty="Codes show here as soon as people have an account." filters={[PROGRAM_FILTER, { key: "status", label: "All links", options: [["ACTIVE", "On"], ["SUSPENDED", "Paused"]] }]}
        heads={["Person", "Code", "Clicks", "Registrations", "Verified", "First payments", "Successful", "Credits", ""]} right={[2, 3, 4, 5, 6, 7]} minWidth={980}
        row={(r, reload) => (
          <tr key={r.id}>
            <td><Who user={r.user} /></td>
            <td><p className="font-mono text-xs font-bold">{r.code}</p><p className="text-xs text-muted">{word(r.program)}</p>{r.status !== "ACTIVE" && <><Status s="SUSPENDED" /><p className="max-w-40 text-xs text-muted">{r.statusReason}</p></>}</td>
            {[r.clicks, r.signups, r.verified, r.paid, r.successful, r.user.total].map((n, i) => <td key={i} className="text-right tabular-nums">{nf(n)}</td>)}
            <td className="text-right"><Act onClick={() => setEdit({ row: r, reload })}>Credits</Act><Act danger={r.status === "ACTIVE"} onClick={() => pause(r, reload)}>{r.status === "ACTIVE" ? "Pause" : "Switch on"}</Act></td>
          </tr>
        )} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Change credits">{edit && <Credits row={edit.row} done={() => { edit.reload(); setEdit(null); }} />}</Modal>
    </>
  );
}

function Credits({ row, done }: { row: Json<UserRow>; done: () => void }) {
  const { run, busy } = useStep();
  const [n, setN] = useState(""), [note, setNote] = useState(""), [error, setError] = useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const delta = Number(n);
    if (!Number.isInteger(delta) || !delta) return setError("Enter a whole number, for example 50 or -20.");
    if (note.trim().length < 3) return setError("Write a short reason.");
    const r = await run({ do: "credits", userId: row.user.id, delta, note }, "Credits changed", done);
    if (typeof r === "string") setError(r);
  };
  return (
    <form onSubmit={send} className="space-y-4" noValidate>
      <p className="text-sm text-muted">{row.user.name} has <b className="text-ink">{nf(row.user.total)}</b> credits, {nf(row.user.credits)} of them their own. Only their own credits can be taken away.</p>
      <Field label="Credits to add (or take away with a minus)" htmlFor="cr-n"><Input id="cr-n" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} placeholder="50 or -20" /></Field>
      <Field label="Reason (the customer sees it in the credit history)" htmlFor="cr-note"><Input id="cr-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
      <Button type="submit" loading={busy}>Save change</Button>
    </form>
  );
}

export function ReferralsView({ review }: { review: "" | "FLAGGED" }) {
  const ask = useConfirm(), { run } = useStep();
  const decide = async (r: Json<ReferralRow>, block: boolean, reload: () => void) => {
    const note = await ask.text({ title: block ? "Block this invite?" : "Is this invite OK?", message: block ? "It never counts. Rewards and commission already given for it are taken back. The customer's own account and plan stay as they are." : "It counts from now on. If all three steps are done, the rewards are given right away.", label: "Reason", required: true, confirmLabel: block ? "Block invite" : "It is OK", danger: block });
    if (note) await run({ do: "review", id: r.id, block, note }, block ? "Invite blocked" : "Invite counts", reload);
  };
  return (
    <>
      {review && <p className="mb-4 rounded-2xl bg-brand-soft p-4 text-sm">Nobody is banned automatically. Invites with several warning signs wait here, and no reward or commission is paid until you decide. A shared internet connection alone never puts someone on this list.</p>}
      <ListView<ReferralRow> view="referrals" title={review ? "Invites waiting for a check" : "Who invited whom"} fixed={review ? { review } : {}} search="Search name, email or code" empty={review ? "Nothing to check. New suspicious invites show here." : "Nobody has joined with an invite yet."} dates
        filters={review ? [PROGRAM_FILTER] : [PROGRAM_FILTER, statuses("PENDING", "SUCCESSFUL", "REVERSED", "BLOCKED"), { key: "review", label: "All checks", options: [["FLAGGED", word("FLAGGED")], ["CLEARED", word("CLEARED")]] }]}
        heads={["Joined", "Invited by", "Customer", "Steps", "Status", "Warning signs", "Commission", ""]} right={[6]} minWidth={1100}
        row={(r, reload) => (
          <tr key={r.id}>
            <td className="whitespace-nowrap text-muted">{dateIN(r.createdAt)}{r.channel && <p className="text-xs">via {r.channel}</p>}</td>
            <td><Who user={r.referrer} note={<p className="font-mono text-[11px] text-muted">{r.code} · {word(r.program)}</p>} /></td>
            <td><Who user={r.referred} /></td>
            <td className="text-xs">{([["Verified", r.verifiedAt], ["First payment", r.firstPaymentAt], ["First design", r.firstDesignAt]] as const).map(([l, d]) => <p key={l} className={d ? "" : "text-muted"}>{l}: {d ? dateIN(d) : r.status === "REVERSED" && l === "First payment" ? "taken back" : "not yet"}</p>)}</td>
            <td><Status s={r.status} />{r.reverseReason && <p className="mt-1 text-xs text-muted">{word(r.reverseReason)}</p>}</td>
            <td className="max-w-64 text-xs">{r.review !== "NONE" && <Status s={r.review} />}{r.flags.length > 0 && <ul className="mt-1 list-disc pl-4 text-muted">{r.flags.map((x) => <li key={x}>{x}</li>)}</ul>}{r.reviewNote && <p className="mt-1">Note: {r.reviewNote}</p>}</td>
            <td className="text-right font-semibold tabular-nums">{r.commissionPaise ? rs(r.commissionPaise) : "—"}</td>
            <td className="text-right">{(r.review === "FLAGGED" || r.status === "BLOCKED") && <Act onClick={() => decide(r, false, reload)}>OK</Act>}{r.status !== "BLOCKED" && <Act danger onClick={() => decide(r, true, reload)}>Block</Act>}</td>
          </tr>
        )} />
    </>
  );
}

export function CommissionsView() {
  const ask = useConfirm(), { run, busy } = useStep();
  const [picked, setPicked] = useState<string[]>([]);
  const [reloads, setReloads] = useState(0);
  const approve = async () => {
    if (!(await ask.confirm({ title: `Approve ${picked.length} commission${picked.length === 1 ? "" : "s"}?`, message: "This also works for rows whose refund time is still running. After that the partner can withdraw the money, so check them first.", confirmLabel: "Approve" }))) return;
    const r = await run<{ approved: number; skipped: string[] }>({ do: "approve", ids: picked }, "");
    if (typeof r !== "string") { await ask.confirm({ title: `${r.approved} approved`, message: r.skipped.length ? `Not approved: ${r.skipped.join(" ")}` : "The partners can withdraw this money now.", confirmLabel: "OK" }); setPicked([]); setReloads((n) => n + 1); }
  };
  const cancel = async (r: Json<CommissionRow>, reload: () => void) => {
    const note = await ask.text({ title: "Cancel this commission?", message: `${r.profile.displayName}: ${rs(r.amountPaise)}. It is taken back and written in the log. This can't be undone.`, label: "Reason", required: true, confirmLabel: "Cancel commission", danger: true });
    if (note) await run({ do: "cancel-commission", id: r.id, note }, "Commission cancelled", reload);
  };
  return (
    <>
      {picked.length > 0 && <div className="sticky top-2 z-20 mb-3 flex items-center gap-3 rounded-2xl bg-night px-4 py-2.5 text-sm text-white shadow-lg"><span className="mr-auto">{picked.length} chosen</span><Button size="sm" variant="sun" loading={busy} onClick={approve}>Approve</Button><button type="button" onClick={() => setPicked([])} className="font-semibold text-white/70 hover:text-white">Clear</button></div>}
      <ListView<CommissionRow> key={reloads} view="commissions" title="Commission transactions" search="Search partner, email or code" empty="Commission shows here after the first affiliate or ambassador sale." dates filters={[PARTNER_FILTER, statuses("PENDING", "APPROVED", "PAID", "REVERSED")]}
        heads={["", "Date", "Partner", "Commission", "Status", "What", "Customer", "Worked out", ""]} right={[3]} minWidth={1180}
        row={(r, reload) => (
          <tr key={r.id}>
            <td>{r.status === "PENDING" && <input type="checkbox" aria-label={`Choose ${r.profile.displayName}, ${rs(r.amountPaise)}`} checked={picked.includes(r.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, r.id] : picked.filter((x) => x !== r.id))} className="size-4 accent-brand" />}</td>
            <td className="whitespace-nowrap text-muted">{dateIN(r.createdAt)}</td>
            <td><Who user={{ name: r.profile.displayName, email: r.profile.user.email }} note={<p className="text-xs text-muted">{word(r.profile.program)}</p>} /></td>
            <td className="text-right font-semibold tabular-nums">{rs(r.amountPaise)}</td>
            <td><Status s={r.status} />{r.status === "PENDING" && <p className="mt-1 whitespace-nowrap text-xs text-muted">{r.holdReason ? "payment dispute open" : `from ${dateIN(r.approveAt)}`}</p>}{r.reverseReason && <p className="mt-1 text-xs text-muted">{word(r.reverseReason)}</p>}{r.withdrawal?.reference && <p className="mt-1 text-xs text-muted">{r.withdrawal.reference}</p>}</td>
            <td><p className="font-semibold">{word(r.kind)}</p><p className="text-xs text-muted">{[r.planName, r.note && word(r.note)].filter(Boolean).join(" · ")}</p>{r.reference && <p className="font-mono text-[11px] text-muted">{r.reference}</p>}</td>
            <td>{r.referral ? <Who user={r.referral.referred} /> : "—"}</td>
            <td className="whitespace-nowrap text-xs text-muted">{r.rateBps && r.basePaise ? <>{percent(r.rateBps)} of {rs(r.basePaise)}<p>paid {rs(r.grossPaise)}{r.level && ` · ${r.level}`}</p></> : "—"}</td>
            <td className="text-right">{(r.status === "PENDING" || (r.status === "APPROVED" && !r.withdrawalId)) && r.kind !== "CLAWBACK" && <Act danger onClick={() => cancel(r, reload)}>Cancel</Act>}</td>
          </tr>
        )} />
    </>
  );
}

export const ReversalsView = () => (
  <>
    <p className="mb-4 rounded-2xl bg-brand-soft p-4 text-sm">Every refund, lost bank dispute or cancelled plan of an invited customer is worked through once and listed here. Refunds themselves are made in Subscriptions.</p>
    <ListView<ReversalRow> view="reversals" title="Refunds and take-backs" search="Search a Razorpay payment ID" empty="No refunds of invited customers so far." dates filters={[{ key: "status", label: "All reasons", options: ["REFUND", "PARTIAL_REFUND", "CHARGEBACK", "CANCELLED", "FRAUD"].map((x) => [x, word(x)]) }]}
      heads={["When", "Reason", "Payment", "Invited by", "Customer", "Commission", "Credits", "Plan days"]} right={[5, 6, 7]} minWidth={960}
      row={(r) => (
        <tr key={r.id}>
          <td className="whitespace-nowrap text-muted">{dateTimeIN(r.createdAt)}</td>
          <td className="font-semibold">{word(r.reason)}</td>
          <td className="font-mono text-xs text-muted">{r.reference ?? "—"}</td>
          <td><Who user={r.referral?.referrer} note={r.referral && <p className="text-xs text-muted">{word(r.referral.program)}</p>} /></td>
          <td><Who user={r.referral?.referred} /></td>
          <td className="text-right tabular-nums">{r.commissionPaise ? rs(r.commissionPaise) : "—"}</td>
          <td className="whitespace-nowrap text-right tabular-nums">{r.creditsDue ? `${r.creditsTaken} of ${r.creditsDue}` : "—"}</td>
          <td className="text-right tabular-nums">{r.premiumDays || "—"}</td>
        </tr>
      )} />
  </>
);

export const AuditView = () => (
  <ListView<AuditRow> view="audit" title="Log of every step" search="Search email, step or ID" empty="Nothing in the log yet." dates filters={[{ key: "status", label: "Everyone", options: [["admin", "Admins only"]] }]}
    heads={["When", "Who", "Step", "Details"]} minWidth={860}
    row={(r) => (
      <tr key={r.id}>
        <td className="whitespace-nowrap text-muted">{dateTimeIN(r.createdAt)}</td>
        <td>{r.user ? <Who user={r.user} /> : <span className="text-muted">Automatic</span>}</td>
        <td><p className="font-semibold">{r.action.replace(/^admin\./, "").replace(/[.-]/g, " ")}</p><p className="font-mono text-[11px] text-muted">{r.entityId}</p></td>
        <td className="max-w-md"><p className="line-clamp-3 break-all font-mono text-[11px] text-muted" title={r.meta ? JSON.stringify(r.meta) : ""}>{r.meta ? JSON.stringify(r.meta) : "—"}</p></td>
      </tr>
    )} />
);
