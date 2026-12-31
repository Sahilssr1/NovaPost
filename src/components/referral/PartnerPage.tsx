import { Clock, IndianRupee, MapPin, PauseCircle, PiggyBank, ShoppingBag, Target, TrendingUp, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { stateName } from "@/lib/billing";
import { appUrl } from "@/lib/site-url";
import { getLocale } from "@/lib/locale";
import { formatIndia } from "@/lib/india-time";
import { dateLocale } from "@/lib/i18n-account";
import { rupees } from "@/lib/creator-rules";
import { referralText, type ReferralKey, type ReferralT } from "@/lib/i18n-referral";
import { getReferralConfig } from "@/lib/referral/config";
import { approveDue } from "@/lib/referral/engine";
import { targetProgress } from "@/lib/referral/commission";
import { ambassadorEligible, balancesOf, partnerOf } from "@/lib/referral/partners";
import { levelAt, maskName, nextLevel, percent, type Level, type PartnerProgram, type ReferralConfig } from "@/lib/referral/rules";
import { activeCustomers, funnel, lastDays, partnerNumbers, series } from "@/lib/referral/stats";
import { PagedRows } from "@/components/ui/Paged";
import { ApplyForm } from "./ApplyForm";
import { MoneyActions } from "./MoneyActions";
import { Bar, DarkCard, Empty, H2, Pill, Tile, cn } from "./parts";
import { Files, SeriesPanel } from "./SeriesPanel";
import { ShareBox } from "./ShareBox";

export function partnerRules(cfg: ReferralConfig, program: PartnerProgram, t: ReferralT) {
  const c = cfg.commission;
  return [
    t(c.exGst ? "rule.base" : "rule.baseFull"),
    c.renewalMonths ? t("rule.renew", { n: c.renewalMonths }) : t("rule.first"),
    t("rule.hold", { n: c.holdDays }),
    ...(program === "AFFILIATE" ? [t(cfg.affiliate.levelPolicy === "ALL" ? "rule.all" : "rule.future")] : []),
    t("rule.refund"),
    t("rule.min", { min: rupees(cfg.payout.minPaise) }),
    t("rule.self"),
  ];
}
export const levelRange = (levels: Level[], i: number, t: ReferralT) => (levels[i + 1] ? t("ap.sales", { a: levels[i].from, b: levels[i + 1].from - 1 }) : t("ap.salesUp", { a: levels[i].from }));

export function LevelTable({ cfg, t, at }: { cfg: ReferralConfig; t: ReferralT; at?: string }) {
  const levels = cfg.affiliate.levels;
  return (
    <ul className="divide-y divide-line">
      {levels.map((l, i) => (
        <li key={l.id} className={cn("flex items-center justify-between gap-3 py-2.5", at === l.id && "-mx-3 rounded-xl bg-brand-soft px-3")}>
          <div><p className="font-bold">{l.name}</p><p className="text-xs text-muted">{levelRange(levels, i, t)}</p></div>
          <p className="font-display text-xl font-extrabold tabular-nums">{percent(l.rateBps)}</p>
        </li>
      ))}
    </ul>
  );
}

/** The affiliate or ambassador page: the application, where it stands, or the dashboard. */
export async function PartnerPage({ user, program }: { user: CurrentUser; program: PartnerProgram }) {
  const [cfg, locale, profile] = await Promise.all([getReferralConfig(), getLocale(), partnerOf(user.id, program)]);
  const t = referralText(locale), amb = program === "AMBASSADOR";
  const rules = (
    <section className="rounded-3xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold">{t("pp.rules")}</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">{partnerRules(cfg, program, t).map((x) => <li key={x}>{x}</li>)}</ul>
      <a href="/terms#referral" className="mt-4 inline-block text-sm font-semibold text-brand hover:underline">{t("pp.terms")}</a>
    </section>
  );
  const earn = (
    <section className="rounded-3xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold">{t("ap.levels")}</h2>
      {amb ? <><p className="mt-2 font-display text-2xl font-extrabold">{t("ap.flat", { p: percent(cfg.ambassador.rateBps) })}</p><p className="mt-1 text-sm text-muted">{t("ap.flatSub")}</p></> : <><p className="mb-2 text-sm text-muted">{t("ap.levelsSub")}</p><LevelTable cfg={cfg} t={t} /></>}
    </section>
  );

  if (!profile || profile.status === "PENDING" || profile.status === "REJECTED") {
    const invited = amb && (await ambassadorEligible(user.id));
    const open = amb ? cfg.ambassador.open : cfg.affiliate.open;
    const blocked = amb && cfg.ambassador.eligibleOnly && !invited;
    const gate = cfg.refer.milestones.find((m) => m.ambassador)?.count ?? 250;
    return (
      <div className="space-y-6">
        <DarkCard><h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">{t(amb ? "am.title" : "af.title")}</h1><p className="mt-3 max-w-2xl text-white/75">{t(amb ? "am.sub" : "af.sub")}</p>{invited && <p className="mt-4 inline-block rounded-full bg-sun px-4 py-1.5 text-sm font-bold text-ink">{t("ap.invited")}</p>}</DarkCard>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
          <section className="rounded-3xl border border-line bg-white p-5 sm:p-6">
            {profile?.status === "PENDING" ? (
              <div className="py-6 text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-sun-soft text-[#7A5B00]"><Clock className="size-6" /></span><h2 className="mt-4 font-display text-xl font-bold">{t("ap.wait")}</h2><p className="mt-1 text-muted">{t("ap.waitSub")}</p></div>
            ) : !open || blocked ? (
              <p className="py-6 text-center text-muted">{open ? t("ap.only", { n: gate, m: cfg.ambassador.eligibleSales }) : t("ap.closed")}</p>
            ) : (
              <>
                {profile?.status === "REJECTED" && <div className="mb-5 rounded-2xl bg-coral-soft p-4 text-sm" role="status"><p className="font-bold text-[#C2392F]">{t("ap.no")}</p>{profile.reviewNote && <p className="mt-1">{t("ap.note", { note: profile.reviewNote })}</p>}<p className="mt-1">{t("ap.noSub")}</p></div>}
                <ApplyForm program={program} locale={locale} draft={{ displayName: profile?.displayName ?? user.name, promoUrl: profile?.promoUrl ?? "", about: profile?.about ?? "", phone: profile?.phone ?? "", state: profile?.state ?? "", district: profile?.district ?? "" }} />
              </>
            )}
          </section>
          <div className="space-y-6">{earn}{rules}</div>
        </div>
      </div>
    );
  }

  await approveDue(profile.id);
  const where = { profileId: profile.id };
  const [bal, num, f, active, code, first, rows, withdrawals, customers, targets] = await Promise.all([
    balancesOf([profile.id]).then((b) => b[profile.id]),
    partnerNumbers([profile.id]).then((b) => b[profile.id]),
    funnel(user.id, program),
    activeCustomers(user.id, program),
    prisma.referralCode.findUnique({ where: { userId_program: { userId: user.id, program } } }),
    series({ program, userId: user.id }, lastDays(30)),
    prisma.commission.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 500, include: { referral: { select: { referred: { select: { name: true } } } } } }),
    prisma.withdrawal.findMany({ where, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.referral.findMany({ where: { referrerId: user.id, program, status: { not: "BLOCKED" } }, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, status: true, createdAt: true, referred: { select: { name: true } }, commissions: { where: { reversedAt: null, kind: { not: "CLAWBACK" } }, orderBy: { createdAt: "asc" }, select: { planName: true, amountPaise: true } } } }),
    prisma.partnerTarget.findMany({ where, orderBy: { month: "desc" }, take: 12 }),
  ]);
  const done = await Promise.all(targets.map((x) => targetProgress(prisma, profile.id, x.month, x.metric)));
  const nf = (n: number) => n.toLocaleString("en-IN");
  const date = (d: Date) => formatIndia(d, { day: "numeric", month: "short", year: "numeric" }, dateLocale(locale));
  const level = levelAt(cfg.affiliate.levels, num.customers), next = nextLevel(cfg.affiliate.levels, num.customers);
  // the rate the next customer brings
  const rate = profile.customRateBps ?? (amb ? cfg.ambassador.rateBps : levelAt(cfg.affiliate.levels, num.customers + 1).rateBps);
  const money = (p: number) => `${p < 0 ? "−" : ""}${rupees(Math.abs(p))}`;
  const openW = withdrawals.some((w) => w.openKey);
  const paused = profile.status === "SUSPENDED";

  return (
    <div className="space-y-8">
      {paused && <div className="flex gap-3 rounded-3xl bg-coral-soft p-5" role="alert"><PauseCircle className="size-6 shrink-0 text-[#C2392F]" /><div><p className="font-bold">{t("ap.paused")}</p><p className="text-sm">{t("ap.pausedSub")}</p>{profile.reviewNote && <p className="mt-1 text-sm">{t("ap.note", { note: profile.reviewNote })}</p>}</div></div>}
      <DarkCard>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white/70">{t(amb ? "am.title" : "af.title")}</p>
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{profile.displayName}</h1>
            {amb && profile.district && <p className="mt-1 flex items-center gap-1.5 text-white/80"><MapPin className="size-4" /> {profile.district}{profile.state ? `, ${stateName(profile.state)}` : ""}</p>}
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.08] px-5 py-3 text-right">
            <p className="text-xs text-white/70">{amb ? t("tab.ambassador") : `${t("pd.level")}: ${level.name}`}</p>
            <p className="font-display text-2xl font-extrabold text-sun">{t("pd.rate", { p: percent(rate) })}</p>
            {profile.customRateBps !== null && <p className="text-xs text-white/70">{t("pd.own")}</p>}
          </div>
        </div>
        {!amb && profile.customRateBps === null && (
          <div className="mb-6"><p className="mb-1.5 text-sm text-white/80">{next ? t("pd.next", { n: nf(next.from - num.customers), level: next.name, p: percent(next.rateBps) }) : t("pd.top")}</p>{next && <Bar value={num.customers} max={next.from} label={t("pd.level")} className="bg-white/15 [&>div]:bg-sun" />}</div>
        )}
        {code && (code.status === "ACTIVE" ? <ShareBox code={code.code} site={appUrl()} text={t("share.partner")} locale={locale} /> : <p className="rounded-2xl bg-white/10 p-4 text-sm">{t("code.off", { why: code.statusReason ?? "" })}</p>)}
      </DarkCard>

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={t("chart.title")}>
          <Tile label={t("pd.sold")} value={nf(num.sales)} note={t("pd.soldSub", { n: nf(num.customers) })} icon={ShoppingBag} />
          <Tile label={t("pd.revenue")} value={money(num.revenuePaise)} note={t("pd.revenueSub")} icon={TrendingUp} />
          <Tile label={t("pd.active")} value={nf(active)} note={t("pd.activeSub")} icon={Users} />
          <Tile label={t("pd.pending")} value={money(bal.pending)} note={t("pd.pendingSub")} icon={Clock} tone="bg-sun-soft text-[#7A5B00]" />
          <Tile label={t("pd.approved")} value={money(bal.approved)} note={t("pd.approvedSub")} icon={IndianRupee} tone="bg-mint-soft text-[#0F6B4F]" />
          <Tile label={t("pd.withdrawn")} value={money(bal.withdrawn)} note={t("pd.withdrawnSub")} icon={PiggyBank} />
        </section>
        <section className="flex flex-col rounded-3xl border border-brand/40 bg-white p-5" aria-labelledby="available">
          <p id="available" className="flex items-center gap-2 text-sm font-semibold text-muted"><Wallet className="size-4 text-brand" /> {t("pd.available")}</p>
          <p className="mt-1 font-display text-4xl font-extrabold tabular-nums">{money(bal.available)}</p>
          <p className="mb-4 mt-1 text-xs text-muted">{bal.available < 0 ? t("pd.minus") : t("pd.availableSub")}{bal.requested > 0 && ` · ${t("pd.requested", { a: money(bal.requested) })}`}{bal.held > 0 && ` · ${t("pd.held", { a: money(bal.held) })}`}</p>
          <MoneyActions program={program} availablePaise={bal.available} minPaise={cfg.payout.minPaise} open={cfg.payout.open && !paused} busyWithdrawal={openW} hint={profile.payoutHint} locale={locale} />
        </section>
      </div>

      {amb && (
        <section aria-labelledby="targets">
          <H2 id="targets">{t("tg.title")}</H2>
          {targets.length === 0 ? <Empty>{t("tg.none")}</Empty> : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {targets.map((x, i) => {
                const met = done[i] >= x.target, val = x.metric === "SALES" ? nf : rupees;
                return (
                  <li key={x.id} className="rounded-3xl border border-line bg-white p-5">
                    <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 font-bold"><Target className="size-4 text-brand" /> {formatIndia(`${x.month}-15T06:00:00Z`, { month: "long", year: "numeric" }, dateLocale(locale))}</p>{met && <Pill status="APPROVED">{t("tg.reached")}</Pill>}</div>
                    <p className="mb-2 mt-3 text-sm">{t(x.metric === "SALES" ? "tg.sales" : "tg.money", { a: val(done[i]), b: val(x.target) })}</p>
                    <Bar value={done[i]} max={x.target} label={t("tg.title")} />
                    <p className="mt-2 text-sm font-semibold text-[#0F6B4F]">{t("tg.inc", { a: rupees(x.incentivePaise) })}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <SeriesPanel program={program} initial={first} locale={locale} />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={t("c.funnel")}>
        <Tile label={t("st.clicks")} value={nf(f.clicks)} />
        <Tile label={t("st.signups")} value={nf(f.signups)} />
        <Tile label={t("st.verified")} value={nf(f.verified)} />
        <Tile label={t("pd.customers")} value={nf(num.customers)} />
      </section>

      <section aria-labelledby="customers">
        <H2 id="customers" sub={t("fr.sub")}>{t("cu.title")}</H2>
        {customers.length === 0 ? <Empty>{t("cu.none")}</Empty> : (
          <PagedRows label={t("cu.title")} locale={locale} minWidth={620} head={<tr>{(["cu.customer", "cu.joined", "cu.plan", "cu.status", "cu.earned"] as const).map((k, i) => <th key={k} className={cn("px-4 py-3", i === 4 && "text-right")}>{t(k)}</th>)}</tr>}
            rows={customers.map((c) => {
              const s = c.status === "PENDING" ? t("s.JOINED") : t(`s.${c.status}` as ReferralKey);
              return {
                key: c.id, text: `${maskName(c.referred.name)} ${date(c.createdAt)} ${s} ${c.commissions.map((x) => x.planName).join(" ")}`,
                node: <tr><td className="px-4 py-3 font-semibold">{maskName(c.referred.name)}</td><td className="whitespace-nowrap px-4 py-3">{date(c.createdAt)}</td><td className="px-4 py-3">{c.commissions.find((x) => x.planName)?.planName ?? "—"}</td><td className="px-4 py-3"><Pill status={c.status === "PENDING" ? "JOINED" : c.status}>{s}</Pill></td><td className="px-4 py-3 text-right font-bold tabular-nums">{money(c.commissions.reduce((n, x) => n + x.amountPaise, 0))}</td></tr>,
              };
            })} />
        )}
      </section>

      <div className="grid items-start gap-8 xl:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="transactions" className="min-w-0">
          <H2 id="transactions">{t("tr.title")}</H2>
          {rows.length === 0 ? <Empty>{t("tr.none")}</Empty> : (
            <PagedRows label={t("tr.title")} locale={locale} minWidth={600} head={<tr>{(["tr.date", "tr.what", "tr.rate", "cu.status", "tr.amount"] as const).map((k, i) => <th key={k} className={cn("px-4 py-3", i === 4 && "text-right")}>{t(k)}</th>)}</tr>}
              rows={rows.map((c) => {
                const back = c.status === "PAID" ? null : c.reverseReason ?? (c.kind === "ADJUSTMENT" || c.kind === "CLAWBACK" ? c.note : null);
                const why = back && `why.${back}` in KNOWN ? t(`why.${back}` as ReferralKey) : c.kind === "ADJUSTMENT" ? c.note : null;
                const s = c.holdReason && c.status !== "PAID" && c.status !== "REVERSED" ? "HELD" : c.status;
                const what = [c.referral && maskName(c.referral.referred.name), c.planName, why].filter(Boolean).join(" · ");
                return {
                  key: c.id, text: `${date(c.createdAt)} ${t(`k.${c.kind}` as ReferralKey)} ${what} ${t(`s.${s}` as ReferralKey)} ${c.id}`,
                  node: (
                    <tr>
                      <td className="whitespace-nowrap px-4 py-3">{date(c.createdAt)}</td>
                      <td className="px-4 py-3"><p className="font-semibold">{t(`k.${c.kind}` as ReferralKey)}</p><p className="text-xs text-muted">{what}</p></td>
                      <td className="whitespace-nowrap px-4 py-3">{c.rateBps ? percent(c.rateBps) : "—"}{c.level && <span className="block text-xs text-muted">{c.level}</span>}</td>
                      <td className="px-4 py-3"><Pill status={s}>{t(`s.${s}` as ReferralKey)}</Pill>{s === "PENDING" && <span className="mt-1 block whitespace-nowrap text-xs text-muted">{t("tr.free", { date: date(c.approveAt) })}</span>}</td>
                      <td className={cn("whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums", c.status === "REVERSED" && "text-muted line-through")}>{money(c.amountPaise)}</td>
                    </tr>
                  ),
                };
              })} />
          )}
          {rows.length > 0 && <Files label={t("dl.rows")} csv={`/api/referral/export?program=${program}&what=rows&format=csv`} xlsx={`/api/referral/export?program=${program}&what=rows&format=xlsx`} className="mt-3" />}
        </section>
        <section aria-labelledby="withdrawals" className="min-w-0">
          <H2 id="withdrawals">{t("wd.title")}</H2>
          {withdrawals.length === 0 ? <Empty>{t("wd.none")}</Empty> : (
            <ul className="divide-y divide-line rounded-3xl border border-line bg-white">
              {withdrawals.map((w) => (
                <li key={w.id} className="px-4 py-4 sm:px-5">
                  <div className="flex items-center justify-between gap-3"><p className="font-display text-lg font-bold tabular-nums">{rupees(w.amountPaise)}</p><Pill status={w.status}>{t(`s.${w.status}` as ReferralKey)}</Pill></div>
                  <p className="text-xs text-muted">{date(w.createdAt)} · {w.payoutHint}</p>
                  {w.status === "PAID" && <p className="mt-1 text-xs">{t("wd.sent", { a: rupees(w.amountPaise - w.tdsPaise) })}{w.tdsPaise ? ` · ${t("wd.tax", { a: rupees(w.tdsPaise) })}` : ""} · {t("wd.ref", { r: w.reference ?? "" })}</p>}
                  {w.remarks && <p className="mt-1 text-sm">{t("ap.note", { note: w.remarks })}</p>}
                  <ol className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">{(w.history as { at: string; status: string }[]).map((h, i) => <li key={i}>{t(`s.${h.status}` as ReferralKey)} {date(new Date(h.at))}</li>)}</ol>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {rules}
    </div>
  );
}
const KNOWN: Record<string, true> = { "why.REFUND": true, "why.PARTIAL_REFUND": true, "why.CHARGEBACK": true, "why.CANCELLED": true, "why.FRAUD": true, "why.TARGET_NOT_REACHED": true, "why.ADMIN": true };
