import type { Metadata } from "next";
import { ArrowDownToLine, Building2, Clapperboard, Coins, Crown, Eraser, Gem, Gift, Hourglass, Image as ImageIcon, Layers, RefreshCw, ShieldCheck, Sparkles, Trophy, Undo2, Wand2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCreditConfig, getWallet } from "@/lib/credits";
import { getEntitlements } from "@/lib/plans";
import { removerConfigured } from "@/lib/remover";
import { getFlags } from "@/lib/settings";
import { razorpayConfigured } from "@/lib/razorpay";
import { includedTier, tierRank } from "@/lib/tiers";
import { formatIndia, indiaDaysUntil, indiaMonthStart } from "@/lib/india-time";
import { accountText, dateLocale, dbText, type AccountKey } from "@/lib/i18n-account";
import { getLocale } from "@/lib/locale";
import { PagedRows } from "@/components/ui/Paged";
import { ButtonLink } from "@/components/ui/Button";
import { Mandala } from "@/components/marketing/Mandala";
import { QuickRecharge } from "@/components/billing/PricingTable";

export const metadata: Metadata = { title: "Credits" };
export const dynamic = "force-dynamic";

/** Look of each history entry type. */
const REASON: Record<string, { label: AccountKey; icon: typeof Coins; tone: string }> = {
  SIGNUP_BONUS: { label: "reason.bonus", icon: Gift, tone: "bg-mint-soft text-[#0F6B4F]" },
  DOWNLOAD: { label: "reason.download", icon: ArrowDownToLine, tone: "bg-coral-soft text-[#C2392F]" },
  REMOVE_BG: { label: "reason.removeBg", icon: Eraser, tone: "bg-coral-soft text-[#C2392F]" },
  MONTHLY: { label: "reason.monthly", icon: RefreshCw, tone: "bg-brand-soft text-brand-deep" },
  RECHARGE: { label: "reason.recharge", icon: Coins, tone: "bg-sun-soft text-[#8A5A00]" },
  REFUND: { label: "reason.refund", icon: Undo2, tone: "bg-paper text-muted" },
  ADMIN: { label: "reason.admin", icon: ShieldCheck, tone: "bg-paper text-muted" },
  REFERRAL: { label: "reason.referral", icon: Gift, tone: "bg-mint-soft text-[#0F6B4F]" },
  MILESTONE: { label: "reason.milestone", icon: Trophy, tone: "bg-sun-soft text-[#8A5A00]" },
  REVERSAL: { label: "reason.reversal", icon: Undo2, tone: "bg-paper text-muted" },
  EXPIRED: { label: "reason.expired", icon: Hourglass, tone: "bg-paper text-muted" },
  PASS: { label: "reason.pass", icon: Crown, tone: "bg-brand-soft text-brand-deep" },
};

const n = (v: number) => v.toLocaleString("en-IN");

export default async function CreditsPage() {
  const user = await requireUser("/dashboard/credits");
  const locale = await getLocale();
  const t = accountText(locale);
  const date = (d: Date, options: Intl.DateTimeFormatOptions) => formatIndia(d, options, dateLocale(locale));
  const dayLabel = (d: Date) => {
    const days = indiaDaysUntil(d);
    return days === 0 ? t("cr.today") : days === -1 ? t("cr.yesterday") : date(d, { day: "numeric", month: "long", year: "numeric" });
  };
  const wallet = await getWallet(user.id); // first: it may add this month's entry to the history
  const [prices, history, packs, ent, flags] = await Promise.all([
    getCreditConfig(),
    prisma.creditTxn.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 500 }),
    prisma.creditPack.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getEntitlements(user.id),
    getFlags(),
  ]);
  const removeBgOn = removerConfigured() && flags.aiBackgroundRemoval;

  const upTo = tierRank(includedTier(ent.limits));
  const hdIncluded = Number(ent.limits.maxExportScale) >= 2;
  const costOf = (c: number, included: boolean) => (included ? prices.standard : c);
  const priceTiles = [
    { label: t("tile.standard"), sub: "PNG · JPG · PDF", cost: prices.standard, icon: ImageIcon, tone: "from-[#EFEAFD] to-white text-brand-deep" },
    { label: "HD", sub: t("tile.hdSub"), cost: costOf(prices.hd, hdIncluded), included: hdIncluded, icon: Sparkles, tone: "from-[#E7F8F0] to-white text-[#0F6B4F]" },
    { label: t("tile.premium"), sub: t("tile.premiumSub"), cost: costOf(prices.premium, upTo >= 1), included: upTo >= 1, icon: Crown, tone: "from-[#FFF6D1] to-white text-[#8A5A00]" },
    { label: t("tile.exclusive"), sub: t("tile.exclusiveSub"), cost: costOf(prices.exclusive, upTo >= 2), included: upTo >= 2, icon: Gem, tone: "from-[#F1EAFE] to-white text-[#5B2FC0]" },
    { label: t("tile.corporate"), sub: t("tile.corporateSub"), cost: costOf(prices.corporate, upTo >= 3), included: upTo >= 3, icon: Building2, tone: "from-[#EEF0F4] to-white text-ink" },
    { label: t("tile.transparent"), sub: t("tile.transparentSub"), cost: prices.transparent, icon: Layers, tone: "from-[#FFE6DF] to-white text-[#C2392F]" },
    { label: t("tile.video"), sub: t("cost.videoSub"), cost: prices.video, icon: Clapperboard, tone: "from-[#FFE3EE] to-white text-[#B4235C]" },
    ...(removeBgOn ? [{ label: t("cost.removeBg"), sub: t("cost.removeBgSub"), cost: prices.removeBg, icon: Eraser, tone: "from-[#E6F1FE] to-white text-[#1F5FA8]" }] : []),
  ];

  // this month at a glance
  const monthStart = indiaMonthStart();
  const thisMonth = history.filter((h) => h.createdAt >= monthStart);
  const used = thisMonth.filter((h) => h.delta < 0 && !["REFUND", "REVERSAL", "EXPIRED"].includes(h.reason)).reduce((s, h) => s - h.delta, 0);
  const downloads = thisMonth.filter((h) => h.reason === "DOWNLOAD").length;
  // credits taken back after a refund weren't used: they come off what was added
  const added = Math.max(0, thisMonth.filter((h) => (h.delta > 0 && h.reason !== "MONTHLY") || h.reason === "REFUND" || h.reason === "REVERSAL").reduce((s, h) => s + h.delta, 0));

  const planPct = wallet.monthlyCredits > 0 ? Math.min(100, Math.round((wallet.planCredits / wallet.monthlyCredits) * 100)) : 0;
  const resetLabel = formatIndia(indiaMonthStart(1), { day: "numeric", month: "short" }, dateLocale(locale));
  const ownShare = wallet.total > 0 ? Math.round((wallet.credits / wallet.total) * 100) : 0;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t("cr.title")}</h1>
          <p className="mt-1 text-muted">{t("cr.sub")}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-sm font-bold text-brand-deep">
          <Crown className="size-4" /> {t("cr.plan", { name: wallet.planName })}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* Wallet */}
        <section className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(150deg,#160C3D_0%,#24135F_45%,#3B2290_100%)] p-6 text-white sm:p-8">
          <div className="absolute inset-0 opacity-[0.2] [background-image:radial-gradient(#FFD447_0.9px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black_10%,transparent_70%)]" aria-hidden />
          <div className="absolute -right-16 -top-16 size-64 rounded-full bg-coral/30 blur-[80px]" aria-hidden />
          <div className="absolute -bottom-24 left-10 size-64 rounded-full bg-[#FF4F8B]/20 blur-[90px]" aria-hidden />
          <Mandala className="absolute -right-14 -top-14 size-56 text-sun/[0.14] animate-[spin_90s_linear_infinite] motion-reduce:animate-none" />

          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-white/70">{t("cr.balance")}</p>
              <p className="mt-1 flex items-baseline gap-2.5">
                <span className="bg-[linear-gradient(180deg,#FFFFFF,#FFE7A3)] bg-clip-text font-display text-6xl font-extrabold tabular-nums text-transparent sm:text-7xl">{n(wallet.total)}</span>
                <span className="text-lg font-bold text-sun">{t("credits")}</span>
              </p>
              <p className="mt-1 text-sm text-white/65">
                {t("cr.approx", { a: n(Math.floor(wallet.total / Math.max(1, prices.standard))), b: n(Math.floor(wallet.total / Math.max(1, prices.video))) })}
              </p>
            </div>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,#FFD447,#FF9F45)] text-ink shadow-[0_12px_30px_-10px_rgb(255_180_70/0.8)] max-sm:hidden">
              <Coins className="size-7" />
            </span>
          </div>

          {/* split bar: own vs plan credits */}
          {wallet.total > 0 && (
            <div className="relative mt-6 flex h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <span className="bg-sun" style={{ width: `${ownShare}%` }} />
              <span className="flex-1 bg-[linear-gradient(90deg,#A78BFA,#7955E9)]" />
            </div>
          )}

          <dl className="relative mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-3 sm:p-4">
              <dt className="flex items-center gap-1.5 text-white/70"><span className="size-2 rounded-full bg-sun" /> {t("cr.own")}</dt>
              <dd className="mt-1 whitespace-nowrap font-display text-2xl font-bold tabular-nums sm:text-3xl">{n(wallet.credits)}</dd>
              <dd className="text-xs text-white/55">{t("cr.ownSub")}</dd>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-3 sm:p-4">
              <dt className="flex items-center gap-1.5 text-white/70"><span className="size-2 rounded-full bg-[#A78BFA]" /> {t("cr.plan", { name: wallet.planName })}</dt>
              <dd className="mt-1 whitespace-nowrap font-display text-2xl font-bold tabular-nums sm:text-3xl">
                {n(wallet.planCredits)}
                {wallet.monthlyCredits > 0 && <span className="text-xs font-semibold text-white/45 sm:text-base"> / {n(wallet.monthlyCredits)}</span>}
              </dd>
              {wallet.monthlyCredits > 0 ? (
                <>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,#A78BFA,#FFD447)]" style={{ width: `${planPct}%` }} />
                  </div>
                  <dd className="mt-1.5 text-xs text-white/55">{t("cr.refill", { date: resetLabel })}</dd>
                </>
              ) : (
                <dd className="text-xs text-white/55">{t("cr.getMonthly")}</dd>
              )}
            </div>
          </dl>

          <div className="relative mt-5 flex flex-wrap gap-2">
            <ButtonLink href="#recharge" variant="sun" size="sm"><Coins className="size-4" /> {t("pack.recharge")}</ButtonLink>
            <ButtonLink href="/pricing" size="sm" className="border border-white/25 bg-white/10 text-white hover:bg-white/20"><Crown className="size-4" /> {t(wallet.monthlyCredits > 0 ? "cr.changeM" : "cr.getM")}</ButtonLink>
          </div>
        </section>

        {/* This month */}
        <section className="grid grid-cols-3 gap-3 lg:grid-cols-1" aria-label={t("cr.month")}>
          {[
            { label: t("cr.used"), value: n(used), icon: ArrowDownToLine, tone: "bg-coral-soft text-[#C2392F]" },
            { label: t("cr.downloads"), value: n(downloads), icon: ImageIcon, tone: "bg-brand-soft text-brand-deep" },
            { label: t("cr.added"), value: added ? `+${n(added)}` : "0", icon: Gift, tone: "bg-mint-soft text-[#0F6B4F]" },
          ].map((s) => (
            <div key={s.label} className={`flex flex-col justify-between gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:rounded-[1.5rem] lg:px-6 ${s.tone}`}>
              <div>
                <p className="font-display text-2xl font-extrabold tabular-nums lg:text-4xl">{s.value}</p>
                <p className="text-xs font-semibold opacity-80 lg:text-sm">{s.label}</p>
              </div>
              <span className="hidden size-12 place-items-center rounded-2xl bg-white/60 lg:grid"><s.icon className="size-6" aria-hidden /></span>
            </div>
          ))}
        </section>
      </div>

      {/* What a download costs */}
      <section className="mt-4 rounded-[2rem] border border-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Wand2 className="size-4 text-brand" aria-hidden /> {t("cost.title")}</h2>
          <p className="text-xs text-muted">{t("cr.costNote", { h: prices.freeRedownloadHours })}</p>
        </div>
        <ul className={`mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 ${removeBgOn ? "xl:grid-cols-8" : "xl:grid-cols-7"}`}>
          {priceTiles.map((p) => (
            <li key={p.label} className={`flex flex-col rounded-2xl bg-gradient-to-br p-3.5 ring-1 ring-line ${p.tone}`}>
              <p.icon className="size-5" aria-hidden />
              <p className="mt-2 text-sm font-bold text-ink">{p.label}</p>
              <p className="text-[11px] leading-tight text-muted">{p.sub}</p>
              <p className="mt-auto pt-2 font-display text-lg font-extrabold tabular-nums">
                {p.cost}
                <span className="ml-1 text-xs font-semibold text-muted">{t(p.cost === 1 ? "credit" : "credits")}</span>
              </p>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${p.included ? "text-[#0F6B4F]" : "invisible"}`}>{t("cr.included")}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Quick recharge */}
      {packs.length > 0 && (
        <section id="recharge" className="mt-8 scroll-mt-24 rounded-[2rem] bg-[linear-gradient(135deg,#FFF6D1,#FFE9D2)] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold">{t("cr.quick")}</h2>
              <p className="text-sm text-[#6B5200]">{t("cr.quickSub")}</p>
            </div>
          </div>
          <QuickRecharge
            packs={packs.map((p) => ({ id: p.id, code: p.code, name: p.name, credits: p.credits, bonus: p.bonus, pricePaise: p.pricePaise, highlight: p.highlight }))}
            paymentsEnabled={razorpayConfigured()}
            locale={locale}
          />
          {!razorpayConfigured() && <p className="mt-3 text-xs text-[#6B5200]">{t("cr.paySoon")}</p>}
        </section>
      )}

      {/* History */}
      <h2 className="mb-3 mt-10 font-display text-xl font-bold">{t("cr.history")}</h2>
      {history.length === 0 ? (
        <div className="grid place-items-center rounded-[2rem] border border-dashed border-line bg-white p-10 text-center">
          <Coins className="size-8 text-sun" />
          <p className="mt-2 font-semibold">{t("cr.empty")}</p>
          <p className="text-sm text-muted">{t("cr.emptySub")}</p>
        </div>
      ) : (
        <PagedRows label={t("cr.history")} locale={locale} rows={history.map((h) => {
          const r = REASON[h.reason] ?? { icon: Coins, tone: "bg-paper text-muted" };
          const label = "label" in r ? t(r.label) : h.reason;
          const Icon = r.icon;
          const plus = h.delta > 0;
          const note = h.note ? dbText(h.note, locale) : label;
          return {
            key: h.id,
            group: dayLabel(h.createdAt),
            text: `${dayLabel(h.createdAt)} ${note} ${label}`,
            node: (
                    <li key={h.id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-paper sm:px-5">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${r.tone}`}>
                        <Icon className="size-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{note}</p>
                        <p className="text-xs text-muted">{label} · {date(h.createdAt, { hour: "numeric", minute: "2-digit" })}</p>
                      </div>
                      <div className="text-right">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums ${plus ? "bg-mint-soft text-[#0F6B4F]" : "bg-coral-soft text-[#C2392F]"}`}>
                          {plus ? "+" : "−"}{n(Math.abs(h.delta))}
                        </span>
                        <p className="mt-0.5 text-xs text-muted tabular-nums">{t("cr.balanceAfter", { n: n(h.balance) })}</p>
                      </div>
                    </li>
            ),
          };
        })} />
      )}
    </>
  );
}
