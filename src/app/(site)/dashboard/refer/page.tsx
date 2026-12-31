import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, Check, Clock, Coins, Crown, Gift, Lock, MousePointerClick, PenTool, Trophy, UserPlus, Wallet, X } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getWallet } from "@/lib/credits";
import { appUrl } from "@/lib/site-url";
import { getLocale } from "@/lib/locale";
import { formatIndia } from "@/lib/india-time";
import { dateLocale, dbText } from "@/lib/i18n-account";
import { referralText } from "@/lib/i18n-referral";
import { rupees } from "@/lib/creator-rules";
import { getReferralConfig } from "@/lib/referral/config";
import { ensureCode } from "@/lib/referral/codes";
import { catchUpMilestones, expireCredits, startWaiting } from "@/lib/referral/engine";
import { maskName, type Milestone } from "@/lib/referral/rules";
import { funnel, lastDays, series } from "@/lib/referral/stats";
import { PagedRows } from "@/components/ui/Paged";
import { ShareBox } from "@/components/referral/ShareBox";
import { Files, SeriesPanel } from "@/components/referral/SeriesPanel";
import { PassButton } from "@/components/referral/PassButton";
import { Bar, DarkCard, Empty, H2, Pill, Tile, cn } from "@/components/referral/parts";

export const metadata: Metadata = { title: "Refer & Earn" };
export const dynamic = "force-dynamic";

const REWARDS = ["REFERRAL", "MILESTONE", "REVERSAL", "EXPIRED", "PASS"];

export default async function ReferPage() {
  const user = await requireUser("/dashboard/refer");
  const [cfg, locale, code] = await Promise.all([getReferralConfig(), getLocale(), ensureCode(user.id)]);
  // what is due by now, also when the hourly job hasn't run yet
  await catchUpMilestones(user.id);
  await expireCredits(user.id);
  await startWaiting(user.id);
  const wallet = await getWallet(user.id);
  const [f, awards, premium, invites, txns, grants, first, plans] = await Promise.all([
    funnel(user.id, "REFER"),
    prisma.milestoneAward.findMany({ where: { userId: user.id } }),
    prisma.premiumGrant.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.referral.findMany({ where: { referrerId: user.id, program: "REFER", status: { not: "BLOCKED" } }, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, status: true, review: true, createdAt: true, verifiedAt: true, firstPaymentAt: true, firstDesignAt: true, referred: { select: { name: true } } } }),
    prisma.creditTxn.findMany({ where: { userId: user.id, reason: { in: REWARDS } }, orderBy: { createdAt: "desc" }, take: 300 }),
    prisma.creditGrant.findMany({ where: { userId: user.id }, select: { amount: true, remaining: true, takenBack: true, status: true } }),
    series({ program: "REFER", userId: user.id }, lastDays(30)),
    prisma.plan.findMany({ select: { id: true, code: true, name: true } }),
  ]);
  const t = referralText(locale), nf = (n: number) => n.toLocaleString("en-IN");
  const date = (d: Date) => formatIndia(d, { day: "numeric", month: "short", year: "numeric" }, dateLocale(locale));
  const r = cfg.refer, now = new Date();
  const earned = grants.reduce((n, g) => n + (g.status === "REVERSED" ? g.amount - g.takenBack : g.amount), 0);
  const left = grants.reduce((n, g) => n + (g.status === "ACTIVE" ? g.remaining : 0), 0);
  const used = txns.filter((x) => x.reason === "EXPIRED").reduce((n, x) => n + x.delta, earned - left);
  const planName = (x: string) => plans.find((p) => p.code === x || p.id === x)?.name ?? "Premium";
  const reward = (m: Milestone) =>
    [m.credits > 0 && t(m.included ? "ms.creditsIn" : "ms.credits", { n: nf(m.credits) }), m.premiumDays > 0 && (m.premiumDays === 365 ? t("ms.year", { plan: planName(r.premiumPlan) }) : t("ms.premium", { n: m.premiumDays, plan: planName(r.premiumPlan) })), m.ambassador && t("ms.amb")].filter(Boolean).join(" + ");
  const awardOf = (m: Milestone) => awards.find((a) => a.milestoneId === m.id);
  const next = r.milestones.find((m) => awardOf(m)?.status !== "AWARDED" && m.count > f.successful);
  const icon = (m: Milestone) => (m.ambassador ? Trophy : m.premiumDays ? Crown : Coins);
  const STEPS = [["cond.1", UserPlus], ["cond.2", Wallet], ["cond.3", PenTool]] as const;

  return (
    <div className="space-y-8">
      <DarkCard>
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl [text-wrap:balance]">{t("hero.title")}</h1>
            <p className="mt-3 max-w-xl text-white/75 [text-wrap:pretty]">{t("hero.sub")}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            {([["hero.you", r.referrerCredits], ["hero.friend", r.friendCredits]] as const).map(([k, n]) => (
              <div key={k} className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.08] p-4 text-center sm:p-5">
                <dt className="text-sm font-semibold text-white/75">{t(k)}</dt>
                <dd className="mt-1 font-display text-4xl font-extrabold tabular-nums text-sun sm:text-5xl">{nf(n)}<span className="mt-1 block text-sm font-bold text-white">{t("credits")}</span></dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-6">
          {code.status !== "ACTIVE" ? <p className="rounded-2xl bg-white/10 p-4 text-sm" role="alert">{t("code.off", { why: code.statusReason ?? "" })}</p>
            : !r.enabled ? <p className="rounded-2xl bg-white/10 p-4 text-sm" role="status">{t("refer.off")}</p>
            : <ShareBox code={code.code} site={appUrl()} text={t("share.text", { n: r.friendCredits })} locale={locale} />}
        </div>
      </DarkCard>

      <section aria-labelledby="count" className="rounded-3xl border border-line bg-white p-5 sm:p-6">
        <H2 id="count" sub={t("cond.sub")}>{t("cond.title")}</H2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([k, Icon], i) => (
            <li key={k} className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-deep"><Icon className="size-5" /></span>
              <div><h3 className="font-bold">{i + 1}. {t(k)}</h3><p className="text-sm text-muted">{t(`${k}t`, { min: rupees(r.minPaymentPaise) })}</p></div>
            </li>
          ))}
        </ol>
        <p className="mt-4 border-t border-line pt-3 text-sm text-muted">{t("cond.refund")} {r.creditExpiryDays ? t("how.expiry", { n: r.creditExpiryDays }) : t("how.noExpiry")} {t("how.use")}</p>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t("chart.title")}>
        <Tile label={t("st.clicks")} value={nf(f.clicks)} icon={MousePointerClick} />
        <Tile label={t("st.signups")} value={nf(f.signups)} icon={UserPlus} />
        <Tile label={t("st.pending")} value={nf(f.pending)} note={t("st.pendingSub")} icon={Clock} tone="bg-sun-soft text-[#7A5B00]" />
        <Tile label={t("st.done")} value={nf(f.successful)} note={t("st.doneSub")} icon={Check} tone="bg-mint-soft text-[#0F6B4F]" />
        <Tile label={t("st.balance")} value={nf(wallet.total)} note={t("st.balanceSub")} icon={Wallet} strong />
        <Tile label={t("st.earned")} value={nf(earned)} note={t("st.earnedSub")} icon={Gift} />
        <Tile label={t("st.used")} value={nf(Math.max(0, used))} note={t("st.left", { n: nf(left) })} icon={Coins} />
        <Tile label={t("st.paid")} value={nf(f.paid)} icon={Award} />
      </section>

      <section aria-labelledby="ms">
        <H2 id="ms" sub={t("ms.sub", { n: nf(f.successful) })}>{t("ms.title")}</H2>
        <div className="mb-4 rounded-3xl border border-line bg-white p-5">
          <p className="text-sm font-semibold">{next ? t("ms.next", { what: reward(next) }) : t("ms.allDone")}</p>
          {next && <div className="mt-2 flex items-center gap-3"><Bar value={f.successful} max={next.count} label={t("ms.title")} className="flex-1" /><span className="text-sm font-bold tabular-nums">{nf(f.successful)} / {nf(next.count)}</span></div>}
        </div>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {r.milestones.map((m) => {
            const a = awardOf(m), open = a?.status === "AWARDED", Icon = icon(m);
            return (
              <li key={m.id} className={cn("flex min-w-0 flex-col rounded-3xl border p-4 transition duration-200 motion-safe:hover:-translate-y-0.5", open ? "border-[#0F6B4F]/25 bg-mint-soft" : "border-line bg-white")}>
                <div className="flex items-center justify-between">
                  <span className={cn("grid size-11 place-items-center rounded-2xl", open ? "bg-[linear-gradient(135deg,#FFD447,#FF9F45)] text-ink" : "bg-paper text-muted")}><Icon className="size-5" /></span>
                  {open ? <Check className="size-5 text-[#0F6B4F]" aria-hidden /> : <Lock className="size-4 text-muted" aria-hidden />}
                </div>
                <p className="mt-3 text-xs font-semibold text-muted">{m.count === 1 ? t("ms.at1") : t("ms.at", { n: nf(m.count) })}</p>
                <p className="mt-0.5 font-bold leading-snug">{reward(m)}</p>
                <div className="mt-auto pt-3">
                  {!open && <Bar value={f.successful} max={m.count} label={t("ms.at", { n: m.count })} className="mb-1.5 h-1.5" />}
                  <p className={cn("text-xs font-semibold", open ? "text-[#0F6B4F]" : "text-muted")}>{open ? t("ms.open") : a?.status === "REVOKED" ? t("ms.revoked") : t("ms.locked", { n: nf(Math.max(0, m.count - f.successful)) })}</p>
                </div>
                {open && m.ambassador && <Link href="/dashboard/refer/ambassador" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">{t("pp.apply")} <ArrowRight className="size-3.5" /></Link>}
              </li>
            );
          })}
        </ul>
      </section>

      {r.pass.enabled && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-white p-5">
          <div><h2 className="font-display text-lg font-bold">{t("pass.title")}</h2><p className="text-sm text-muted">{t("pass.text", { c: r.pass.credits, n: r.pass.days, plan: planName(r.pass.planCode) })}</p></div>
          <PassButton locale={locale} credits={r.pass.credits} days={r.pass.days} plan={planName(r.pass.planCode)} enough={wallet.credits >= r.pass.credits} />
        </section>
      )}

      <SeriesPanel program="REFER" initial={first} locale={locale} />

      <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="friends" className="min-w-0">
          <H2 id="friends" sub={t("fr.sub")}>{t("fr.title")}</H2>
          {invites.length === 0 ? <Empty>{t("fr.none")}</Empty> : (
            <PagedRows label={t("fr.title")} locale={locale} rows={invites.map((x) => {
              const steps = [["cond.1", x.verifiedAt], ["cond.2", x.firstPaymentAt], ["cond.3", x.firstDesignAt]] as const;
              return {
                key: x.id, text: `${maskName(x.referred.name)} ${date(x.createdAt)} ${t(`s.${x.status}` as "s.PENDING")}`,
                node: (
                  <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1"><p className="font-semibold">{maskName(x.referred.name)}</p><p className="text-xs text-muted">{t("fr.joined", { date: date(x.createdAt) })}{x.review === "FLAGGED" ? ` · ${t("fr.check")}` : ""}</p></div>
                    <ul className="order-last flex w-full flex-wrap gap-x-3 gap-y-1 sm:order-none sm:w-auto">
                      {steps.map(([k, ok]) => <li key={k} className={cn("flex items-center gap-1 text-xs font-semibold", ok ? "text-[#0F6B4F]" : "text-muted")}>{ok ? <Check className="size-3.5" /> : <X className="size-3.5 opacity-60" />}<span className="sr-only">{ok ? "✓" : "–"}</span>{t(k)}</li>)}
                    </ul>
                    <Pill status={x.status}>{t(`s.${x.status}` as "s.PENDING")}</Pill>
                  </li>
                ),
              };
            })} />
          )}
          {invites.length > 0 && <Files label={t("fr.title")} csv="/api/referral/export?program=REFER&what=rows&format=csv" xlsx="/api/referral/export?program=REFER&what=rows&format=xlsx" className="mt-3" />}
        </section>

        <div className="min-w-0 space-y-8">
          <section aria-labelledby="premium">
            <H2 id="premium">{t("pr.title")}</H2>
            {premium.length === 0 ? <Empty>{t("pr.none")}</Empty> : (
              <ul className="divide-y divide-line rounded-3xl border border-line bg-white">
                {premium.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-sun-soft text-[#7A5B00]"><Crown className="size-5" /></span>
                    <div className="min-w-0"><p className="font-semibold">{t("pr.days", { n: g.days, plan: planName(g.planId) })}</p>
                      <p className="text-xs text-muted">{g.status === "REVOKED" ? t("pr.back") : g.status === "QUEUED" ? t("pr.wait") : g.endsAt! <= now ? t("pr.ended", { date: date(g.endsAt!) }) : g.startsAt! > now ? t("pr.from", { date: date(g.startsAt!), date2: date(g.endsAt!) }) : t("pr.run", { date: date(g.endsAt!) })}</p></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="history">
            <H2 id="history">{t("tx.title")}</H2>
            {txns.length === 0 ? <Empty>{t("tx.none")}</Empty> : (
              <PagedRows label={t("tx.title")} locale={locale} rows={txns.map((x) => ({
                key: x.id, text: `${dbText(x.note ?? "", locale)} ${date(x.createdAt)}`,
                node: (
                  <li className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0"><p className="text-sm font-semibold">{dbText(x.note ?? "", locale)}</p><p className="text-xs text-muted">{date(x.createdAt)}</p></div>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums", x.delta > 0 ? "bg-mint-soft text-[#0F6B4F]" : "bg-coral-soft text-[#C2392F]")}>{x.delta > 0 ? "+" : "−"}{nf(Math.abs(x.delta))}</span>
                  </li>
                ),
              }))} />
            )}
            <Link href="/dashboard/credits" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">{t("tx.all")}</Link>
          </section>
        </div>
      </div>
    </div>
  );
}
