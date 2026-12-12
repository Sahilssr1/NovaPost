import Link from "next/link";
import { getAdminStats } from "@/lib/admin-stats";
import { requireAdmin } from "@/lib/auth";
import { formatINR } from "@/lib/plans";
import { getFormat } from "@/lib/design/formats";
import { adminLinks } from "@/lib/admin-host-server";
import { DayBars, PageHead, Panel, Stat, dateTimeIN } from "@/components/admin/ui";

export const metadata = { title: { absolute: "Overview · Kalavix Admin" } };
export const dynamic = "force-dynamic";

const ACTIONS: Record<string, string> = {
  "user.signup": "signed up",
  "user.login": "logged in",
  "user.password.change": "changed their password",
  "design.create": "created a design",
  "template.create": "added a template",
  "template.update": "edited a template",
  "template.design.update": "edited a template design",
  "template.delete": "deleted a template",
  "payment.failed": "had a payment fail",
  "admin.settings.update": "changed site settings",
  "admin.subscription.grant": "gave a user a plan",
  "admin.subscription.cancel": "cancelled a subscription",
  "admin.user.update": "updated a user",
};

export default async function AdminOverview() {
  const user = await requireAdmin();
  const s = await getAdminStats();
  const { href } = await adminLinks();
  const t = s.totals;
  const maxFormat = Math.max(1, ...s.downloadsByFormat.map((d) => d.count));
  return (
    <>
      <PageHead title={`Namaste, ${user.name.split(" ")[0]}`} sub="How Kalavix is doing right now.">
        <Link href={href("/admin/templates?new=1")} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-deep">
          + New template
        </Link>
      </PageHead>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Users" value={t.users.toLocaleString("en-IN")} note={`+${t.users30} in 30 days`} icon="Users" />
        <Stat label="Live templates" value={t.templates.toLocaleString("en-IN")} note={`${t.drafts} drafts`} icon="LayoutTemplate" tint="bg-coral-soft text-[#C2392F]" />
        <Stat label="Designs made" value={t.designs.toLocaleString("en-IN")} note={`${t.downloads30} downloads in 30 days`} icon="Palette" tint="bg-mint-soft text-[#0F6B4F]" />
        <Stat label="Revenue" value={formatINR(t.revenuePaise)} note={s.activeSubs.length ? s.activeSubs.map((a) => `${a.count} ${a.plan}`).join(" · ") : "No paid plans yet"} icon="IndianRupee" tint="bg-sun-soft text-[#7A5B00]" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Sign-ups">
          <DayBars label="Last 14 days" data={s.days.map((d) => ({ day: d.day, value: d.signups }))} />
        </Panel>
        <Panel title="Downloads">
          <DayBars label="Last 14 days" data={s.days.map((d) => ({ day: d.day, value: d.downloads }))} />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Most used templates" action={<Link href={href("/admin/templates")} className="text-sm font-semibold text-brand hover:underline">All →</Link>} className="lg:col-span-2">
          {s.topTemplates.length === 0 ? (
            <p className="text-sm text-muted">No templates yet.</p>
          ) : (
            <ol className="divide-y divide-line">
              {s.topTemplates.map((tp, i) => (
                <li key={tp.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-5 text-right text-sm font-bold tabular-nums text-muted">{i + 1}</span>
                  <Link href={href(`/admin/templates/${tp.id}/edit`)} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-brand">
                    {tp.title}
                  </Link>
                  <span className="hidden text-xs text-muted sm:inline">{getFormat(tp.format)?.name ?? tp.format}</span>
                  <span className="w-16 text-right text-sm tabular-nums">{tp.useCount} uses</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title="Downloads by format">
          {s.downloadsByFormat.length === 0 ? (
            <p className="text-sm text-muted">No downloads yet.</p>
          ) : (
            <ul className="space-y-3">
              {s.downloadsByFormat.sort((a, b) => b.count - a.count).map((d) => (
                <li key={d.format}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold">{d.format}</span>
                    <span className="tabular-nums text-muted">{d.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-ink/5">
                    <div className="h-2 rounded-full bg-brand" style={{ width: `${(d.count / maxFormat) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" className="mt-4">
        {s.recentActivity.length === 0 ? (
          <p className="text-sm text-muted">Nothing has happened yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {s.recentActivity.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-2.5 text-sm">
                <span className="font-semibold">{a.user?.name ?? "System"}</span>
                <span className="text-muted">{ACTIONS[a.action] ?? a.action.replace(/[._]/g, " ")}</span>
                <span className="ml-auto text-xs tabular-nums text-muted">{dateTimeIN(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
