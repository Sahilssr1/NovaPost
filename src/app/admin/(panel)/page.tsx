import Link from "next/link";
import {
  ArrowDownToLine, CalendarDays, CheckCircle2, Clock3, Crown, Download, FileUp, IndianRupee, LayoutTemplate, LogIn, Palette, Plus, Settings,
  UserPlus, Users, type LucideIcon,
} from "lucide-react";
import { getAdminStats } from "@/lib/admin-stats";
import { creatorTodo } from "@/lib/creators";
import { requireAdmin } from "@/lib/auth";
import { formatINR } from "@/lib/plans";
import { getFormat } from "@/lib/design/formats";
import { thumbSrc } from "@/lib/thumbs";
import { TIERS, TIER_INFO } from "@/lib/tiers";
import { adminLinks } from "@/lib/admin-host-server";
import { TrendChart } from "@/components/admin/TrendChart";

export const metadata = { title: { absolute: "Overview · Kalavix Admin" } };
export const dynamic = "force-dynamic";

const ACTIONS: Record<string, string> = {
  "user.signup": "signed up",
  "user.login": "logged in",
  "user.password.change": "changed their password",
  "design.create": "created a design",
  "template.create": "added a template",
  "template.update": "edited template details",
  "template.design.update": "edited a template design",
  "template.delete": "deleted a template",
  "template.variants": "made template variants",
  "template.bulk.tier": "changed tiers in bulk",
  "template.bulk.status": "published or unpublished templates in bulk",
  "payment.paid": "paid",
  "payment.failed": "had a payment fail",
  "admin.settings.update": "changed site settings",
  "admin.subscription.grant": "gave a user a plan",
  "admin.subscription.cancel": "cancelled a subscription",
  "admin.user.update": "updated a user",
  "admin.creator.approve": "approved a creator design",
  "admin.creator.reject": "rejected a creator design",
  "creator.submit": "sent a design for review",
};
/** icon + colour for each kind of activity */
const ACTION_ICON = (a: string, published: boolean): [LucideIcon, string] =>
  published ? [CheckCircle2, "bg-mint-soft text-[#0F6B4F]"]
  : a === "user.signup" ? [UserPlus, "bg-coral-soft text-[#C2392F]"]
  : a.startsWith("user.") ? [LogIn, "bg-ink/5 text-muted"]
  : a.startsWith("template.") ? [LayoutTemplate, "bg-brand-soft text-brand"]
  : a.startsWith("payment.") ? [IndianRupee, "bg-sun-soft text-[#7A5B00]"]
  : a.startsWith("design.") || a.startsWith("creator.") ? [Palette, "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"]
  : [Settings, "bg-ink/5 text-muted"];

const fmtName = (f: string) => getFormat(f)?.name ?? f;
const ago = (d: Date) => {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
};
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const AVATAR = ["bg-brand-soft text-brand", "bg-mint-soft text-[#0F6B4F]", "bg-coral-soft text-[#C2392F]", "bg-sun-soft text-[#7A5B00]", "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"];
/** a festival is "covered" once it has this many live templates */
const ENOUGH = 3;

export default async function AdminOverview() {
  const user = await requireAdmin();
  const full = user.role === "ADMIN"; // editors see no money and no customers
  const [s, todo] = await Promise.all([getAdminStats(full), creatorTodo()]);
  const { href } = await adminLinks();
  const t = s.totals;
  const today = s.today, yest = s.yesterday;
  const dateLine = s.todayDate.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const maxTier = Math.max(1, ...s.liveByTier.map((x) => x.count));
  const maxFormat = Math.max(1, ...s.liveByFormat.map((x) => x.count));
  const maxDl = Math.max(1, ...s.downloadsByFormat.map((x) => x.count));
  const todayKey = s.month.todayKey;
  const nextFest = s.festivals.find((f) => f.day >= todayKey);
  const nextFestDays = nextFest ? Math.round((Date.parse(nextFest.day) - Date.parse(todayKey)) / 86400000) : 0;
  const activityToday = s.recentActivity.filter((a) => a.createdAt >= s.todayDate);
  const activityEarlier = s.recentActivity.filter((a) => a.createdAt < s.todayDate);

  return (
    <div className="font-sans text-[13px]">
      <div className="grid gap-4 lg:grid-cols-3">
        {/* welcome banner + today's numbers */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          <section className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl border border-brand/15 bg-gradient-to-br from-brand-soft via-white to-white p-5 dark:via-[var(--surface)] dark:to-[var(--surface)] shadow-card sm:p-6">
            <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-brand/10 blur-2xl" aria-hidden />
            <div className="relative">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted">{dateLine}</p>
                <h1 className="mt-1 text-xl font-bold leading-snug tracking-tight sm:text-2xl">
                  Namaste, {user.name.split(" ")[0]} 👋
                  <span className="block text-base font-semibold text-ink/70 sm:text-lg">
                    Here&apos;s how Kalavix is <em className="font-bold not-italic text-brand">growing</em> today
                  </span>
                </h1>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={href("/admin/templates/import")} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-xs font-semibold hover:bg-paper">
                  <FileUp className="size-3.5" /> Import
                </Link>
                <Link href={href("/admin/templates?new=1")} className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-deep">
                  <Plus className="size-3.5" /> New template
                </Link>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {nextFest && (
                <Link href={href("/admin/catalog/festivals")} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs ring-1 ring-brand/15 hover:ring-brand/40">
                  <CalendarDays className="size-3.5 text-brand" />
                  <span><b className="font-semibold">{nextFest.name}</b> {nextFestDays === 0 ? "is today" : nextFestDays === 1 ? "is tomorrow" : `in ${nextFestDays} days`}</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${nextFest.live >= ENOUGH ? "bg-mint-soft text-[#0F6B4F]" : "bg-sun-soft text-[#7A5B00]"}`}>{nextFest.live} live</span>
                </Link>
              )}
              {t.drafts > 0 && (
                <Link href={href("/admin/templates?status=DRAFT")} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs ring-1 ring-brand/15 hover:ring-brand/40">
                  <LayoutTemplate className="size-3.5 text-brand" />
                  <span><b className="font-semibold">{t.drafts} drafts</b> waiting to be published</span>
                </Link>
              )}
              {t.pendingReview > 0 && (
                <Link href={href("/admin/creators/review")} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs ring-1 ring-brand/15 hover:ring-brand/40">
                  <Palette className="size-3.5 text-brand" />
                  <span><b className="font-semibold">{t.pendingReview}</b> creator design{t.pendingReview === 1 ? "" : "s"} to review</span>
                </Link>
              )}
              {full && todo.applications > 0 && (
                <Link href={href("/admin/creators")} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs ring-1 ring-brand/15 hover:ring-brand/40">
                  <UserPlus className="size-3.5 text-brand" />
                  <span><b className="font-semibold">{todo.applications}</b> creator application{todo.applications === 1 ? "" : "s"}</span>
                </Link>
              )}
              {full && todo.payouts > 0 && (
                <Link href={href("/admin/creators/payouts")} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs ring-1 ring-brand/15 hover:ring-brand/40">
                  <IndianRupee className="size-3.5 text-brand" />
                  <span><b className="font-semibold">{todo.payouts}</b> creator{todo.payouts === 1 ? "" : "s"} to pay</span>
                </Link>
              )}
            </div>
            </div>
            <div className="relative mt-auto grid grid-cols-3 gap-2 pt-5 sm:gap-3">
              <BigToday label="Published today" value={today.published} prev={yest.published} href={href("/admin/templates?status=PUBLISHED")} />
              <BigToday label="Imported today" value={today.imported} prev={yest.imported} href={href("/admin/templates/import")} />
              <BigToday label="Created today" value={today.created} prev={yest.created} href={href("/admin/templates?status=DRAFT")} />
            </div>
          </section>

          <div className={`grid gap-2.5 sm:gap-4 ${full ? "grid-cols-3" : "grid-cols-2"}`}>
            <SmallToday icon={UserPlus} tint="bg-coral-soft text-[#C2392F]" label="Sign-ups today" value={today.signups.toLocaleString("en-IN")} prev={yest.signups} diff={today.signups - yest.signups} />
            <SmallToday icon={Download} tint="bg-sun-soft text-[#7A5B00]" label="Downloads today" value={today.downloads.toLocaleString("en-IN")} prev={yest.downloads} diff={today.downloads - yest.downloads} />
            {full && <SmallToday icon={IndianRupee} tint="bg-mint-soft text-[#0F6B4F]" label="Revenue today" value={formatINR(today.revenuePaise)} prev={formatINR(yest.revenuePaise)} diff={today.revenuePaise - yest.revenuePaise} />}
          </div>
        </div>

        {/* festival calendar */}
        <Card title="Festival calendar" icon={CalendarDays} className="lg:row-span-1" action={<Link href={href("/admin/catalog/festivals")} className="text-xs font-semibold text-brand hover:underline">All →</Link>}>
          <MonthGrid monthKey={s.month.key} todayKey={todayKey} festivals={s.festivals} />
          <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">Coming up</p>
          {(() => {
            const next = s.festivals.filter((f) => f.day >= todayKey).slice(0, 3);
            if (next.length === 0) return <p className="text-xs text-muted">No festivals in the next 60 days.</p>;
            return (
              <ul className="space-y-1.5">
                {next.map((f) => {
                  const days = Math.round((Date.parse(f.day) - Date.parse(todayKey)) / 86400000);
                  return (
                    <li key={f.id} className="flex items-center gap-2.5 rounded-xl bg-paper/70 px-2.5 py-2">
                      <span className="grid w-9 shrink-0 text-center leading-none">
                        <span className="text-sm font-bold">{f.day.slice(8)}</span>
                        <span className="text-[9px] font-semibold uppercase text-muted">{new Date(f.day + "T00:00:00").toLocaleDateString("en-IN", { month: "short" })}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">{f.name}</span>
                        <span className="text-[10px] text-muted">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}{f.tentative ? " · date may change" : ""}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${f.live >= ENOUGH ? "bg-mint-soft text-[#0F6B4F]" : "bg-sun-soft text-[#7A5B00]"}`}>
                        {f.live >= ENOUGH ? `${f.live} live` : f.live === 0 ? "Needs designs" : `Only ${f.live}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            );
          })()}
        </Card>
      </div>

      {/* totals */}
      <div className={`mt-4 grid grid-cols-2 gap-2.5 sm:gap-4 ${full ? "xl:grid-cols-4" : "lg:grid-cols-3 [&>*:first-child]:max-lg:col-span-2"}`}>
        <Total icon={LayoutTemplate} label="Live templates" value={t.templates.toLocaleString("en-IN")} note={`${t.drafts} drafts · ${t.pendingReview} in review · ${t.importedTotal} imported`} />
        <Total icon={Users} label="Users" value={t.users.toLocaleString("en-IN")} note={`+${t.users30} in the last 30 days`} />
        <Total icon={Palette} label="Designs made" value={t.designs.toLocaleString("en-IN")} note={`${t.downloads30.toLocaleString("en-IN")} downloads in 30 days`} />
        {full && <Total icon={Crown} label="Revenue (all time)" value={formatINR(t.revenuePaise)} note={s.activeSubs.length ? s.activeSubs.map((a) => `${a.count} ${a.plan}`).join(" · ") : "No active paid plans"} />}
      </div>

      {/* chart + library */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Last 14 days" className="lg:col-span-2">
          <TrendChart days={s.days} money={full} />
        </Card>
        <Card title="Live library" action={<Link href={href("/admin/templates")} className="text-xs font-semibold text-brand hover:underline">Manage →</Link>}>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">By tier</p>
          <ul className="space-y-2">
            {TIERS.map((tier) => {
              const n = s.liveByTier.find((x) => x.tier === tier)?.count ?? 0;
              return (
                <li key={tier}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-medium"><span className={`size-2 rounded-full ring-1 ring-line ${TIER_INFO[tier].dot}`} />{TIER_INFO[tier].label}</span>
                    <span className="tabular-nums text-muted">{n}</span>
                  </div>
                  <Bar pct={(n / maxTier) * 100} />
                </li>
              );
            })}
          </ul>
          <p className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wide text-muted">Top sizes</p>
          <ul className="space-y-2">
            {s.liveByFormat.slice(0, 5).map((f) => (
              <li key={f.format}>
                <div className="mb-1 flex justify-between gap-2 text-xs">
                  <span className="truncate font-medium">{fmtName(f.format)}</span>
                  <span className="tabular-nums text-muted">{f.count}</span>
                </div>
                <Bar pct={(f.count / maxFormat) * 100} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* recently published + activity feed */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Recently published" className="lg:col-span-2" action={<Link href={href("/admin/templates?status=PUBLISHED")} className="text-xs font-semibold text-brand hover:underline">All live →</Link>}>
          {s.recentlyPublished.length === 0 ? (
            <Empty>Nothing published yet.</Empty>
          ) : (
            <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-6">
              {s.recentlyPublished.map((tp) => (
                <li key={tp.id} className="min-w-0">
                  <Link href={href(`/admin/templates/${tp.id}/edit`)} className="group block">
                    <span className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-paper p-1.5 ring-1 ring-line transition group-hover:ring-brand">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumbSrc(tp)} alt="" loading="lazy" className="max-h-full max-w-full rounded-md object-contain" />
                    </span>
                    <span className="mt-1.5 block truncate text-xs font-medium group-hover:text-brand">{tp.title}</span>
                    <span className="block truncate text-[11px] text-muted">{tp.publishedAt ? ago(tp.publishedAt) : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Activity" action={activityToday.length > 0 ? <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">{activityToday.length} today</span> : undefined}>
          {s.recentActivity.length === 0 ? (
            <Empty>Nothing has happened yet.</Empty>
          ) : (
            <div className="space-y-3">
              {([["Today", activityToday], ["Earlier", activityEarlier]] as const).map(([label, list]) =>
                list.length === 0 ? null : (
                  <div key={label}>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
                    <ul className="space-y-1">
                      {list.map((a) => {
                        const meta = a.meta as { status?: string } | null;
                        const published = a.action === "template.update" && meta?.status === "PUBLISHED";
                        const what = published ? "published a template" : ACTIONS[a.action] ?? a.action.replace(/[._]/g, " ");
                        const [Icon, tint] = ACTION_ICON(a.action, published);
                        return (
                          <li key={a.id} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 hover:bg-paper/70">
                            <span className={`grid size-7 shrink-0 place-items-center rounded-full ${tint}`}><Icon className="size-3.5" /></span>
                            <span className="min-w-0 flex-1 text-xs leading-snug">
                              <b className="font-semibold">{a.user?.name ?? "System"}</b> <span className="text-muted">{what}</span>
                            </span>
                            <span className="shrink-0 whitespace-nowrap text-[10px] tabular-nums text-muted">{ago(a.createdAt)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ),
              )}
            </div>
          )}
        </Card>
      </div>

      {/* most used + new users / downloads */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Most used templates" className="lg:col-span-2">
          {s.topTemplates.length === 0 ? (
            <Empty>No templates yet.</Empty>
          ) : (
            <ol className="-my-1 divide-y divide-line">
              {s.topTemplates.map((tp, i) => (
                <li key={tp.id} className="flex items-center gap-3 py-2">
                  <span className="w-4 text-right text-xs font-semibold tabular-nums text-muted">{i + 1}</span>
                  <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-paper ring-1 ring-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumbSrc(tp)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                  </span>
                  <Link href={href(`/admin/templates/${tp.id}/edit`)} className="min-w-0 flex-1 truncate text-xs font-medium hover:text-brand">{tp.title}</Link>
                  <span className="hidden text-[11px] text-muted sm:inline">{fmtName(tp.format)}</span>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] tabular-nums"><b className="font-semibold">{tp.useCount}</b> <span className="text-muted">uses</span></span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <div className="space-y-4">
          {full && <Card title="New users">
            {s.newUsers.length === 0 ? (
              <Empty>No users yet.</Empty>
            ) : (
              <>
                <div className="flex -space-x-2">
                  {s.newUsers.map((u, i) => (
                    <span key={u.id} title={u.name} className={`grid size-9 place-items-center rounded-full text-[11px] font-bold ring-2 ring-white dark:ring-[var(--surface)] ${AVATAR[i % AVATAR.length]}`}>{initials(u.name)}</span>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-muted">
                  Newest: <b className="font-semibold text-ink">{s.newUsers[0].name}</b> · {ago(s.newUsers[0].createdAt)}
                </p>
              </>
            )}
          </Card>}
          <Card title="Downloads by type">
            {s.downloadsByFormat.length === 0 ? (
              <Empty>No downloads yet.</Empty>
            ) : (
              <ul className="space-y-2.5">
                {s.downloadsByFormat.map((d) => (
                  <li key={d.format}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-medium"><ArrowDownToLine className="size-3 text-muted" />{d.format.toUpperCase()}</span>
                      <span className="tabular-nums text-muted">{d.count.toLocaleString("en-IN")}</span>
                    </div>
                    <Bar pct={(d.count / maxDl) * 100} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, icon: Icon, action, children, className = "" }: { title: string; icon?: LucideIcon; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">{Icon && <Icon className="size-4 text-brand" />}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Change({ diff, text }: { diff: number; text?: string }) {
  if (diff === 0) return <span className="rounded-full bg-ink/5 px-1.5 py-0.5 text-[10px] font-semibold text-muted">same</span>;
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${diff > 0 ? "bg-mint-soft text-[#0F6B4F]" : "bg-coral-soft text-[#C2392F]"}`}>
      {diff > 0 ? "▲" : "▼"} {text ?? Math.abs(diff)}
    </span>
  );
}

function BigToday({ label, value, prev, href }: { label: string; value: number; prev: number; href: string }) {
  return (
    <Link href={href} className="group rounded-2xl bg-white/80 p-3 ring-1 ring-brand/10 backdrop-blur transition hover:ring-brand/40 sm:p-4">
      <span className="block text-[11px] font-medium text-muted">{label}</span>
      <span className="mt-1 block text-3xl font-bold leading-none tabular-nums text-ink sm:text-4xl">{value.toLocaleString("en-IN")}</span>
      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
        <Change diff={value - prev} /> <span className="hidden sm:inline">yesterday {prev}</span>
      </span>
    </Link>
  );
}

function SmallToday({ icon: Icon, tint, label, value, prev, diff }: { icon: LucideIcon; tint: string; label: string; value: string; prev: number | string; diff: number }) {
  return (
    <div className="min-w-0 rounded-3xl border border-line bg-white p-3 shadow-card sm:p-4">
      <div className="flex items-center justify-between gap-1">
        <span className={`grid size-7 place-items-center rounded-full ${tint}`}><Icon className="size-3.5" /></span>
        <span className="hidden sm:block"><Change diff={diff} text={typeof prev === "string" ? (diff > 0 ? "up" : "down") : undefined} /></span>
      </div>
      <p className="mt-2 truncate text-[11px] font-medium text-muted">{label}</p>
      <p className="truncate text-lg font-bold leading-tight tabular-nums">{value}</p>
      <p className="mt-0.5 truncate text-[10px] text-muted">Yesterday {typeof prev === "number" ? prev.toLocaleString("en-IN") : prev}</p>
    </div>
  );
}

function Total({ icon: Icon, label, value, note }: { icon: LucideIcon; label: string; value: string; note: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-3xl border border-line bg-white p-3.5 shadow-card sm:p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon className="size-4" /></span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted">{label}</p>
        <p className="text-lg font-bold leading-tight tabular-nums">{value}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted" title={note}>{note}</p>
      </div>
    </div>
  );
}

function MonthGrid({ monthKey, todayKey, festivals }: { monthKey: string; todayKey: string; festivals: { id: string; name: string; day: string; live: number }[] }) {
  const [y, m] = monthKey.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const byDay = new Map<number, { name: string; live: number }[]>();
  for (const f of festivals) if (f.day.startsWith(monthKey)) {
    const d = +f.day.slice(8);
    byDay.set(d, [...(byDay.get(d) ?? []), f]);
  }
  const todayNum = todayKey.startsWith(monthKey) ? +todayKey.slice(8) : -1;
  return (
    <div>
      <p className="mb-2 text-xs font-semibold">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</p>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[11px]">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="pb-1 text-[10px] font-semibold text-muted">{d}</span>)}
        {Array.from({ length: offset }).map((_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: daysIn }).map((_, i) => {
          const d = i + 1;
          const fest = byDay.get(d);
          const covered = fest?.every((f) => f.live >= ENOUGH);
          return (
            <span key={d} className="flex justify-center" title={fest ? fest.map((f) => `${f.name}: ${f.live} live`).join("\n") : undefined}>
              <span
                className={[
                  "relative grid size-6 place-items-center rounded-full tabular-nums",
                  d === todayNum ? "bg-brand font-bold text-white" : d < todayNum ? "text-muted/60" : "",
                  fest && d !== todayNum ? (covered ? "bg-mint-soft font-semibold text-[#0F6B4F]" : "bg-sun-soft font-semibold text-[#7A5B00]") : "",
                ].join(" ")}
              >
                {d}
                {fest && <span className={`absolute -bottom-0.5 size-1 rounded-full ${covered ? "bg-[#2BB673]" : "bg-[#F5A524]"}`} />}
              </span>
            </span>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3 text-[10px] text-muted">
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-[#2BB673]" /> {ENOUGH}+ live designs</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-[#F5A524]" /> needs designs</span>
      </div>
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 rounded-full bg-ink/5">
      <div className="h-1.5 rounded-full bg-brand" style={{ width: `${Math.max(pct, pct > 0 ? 2 : 0)}%` }} />
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 py-6 text-xs text-muted"><Clock3 className="size-3.5" />{children}</p>
  );
}

