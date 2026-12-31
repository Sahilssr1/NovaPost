import { requireAdmin } from "@/lib/auth";
import { AdminNav, type AdminNavItem } from "@/components/admin/AdminNav";
import { adminLinks } from "@/lib/admin-host-server";
import { creatorTodo } from "@/lib/creators";
import { adminTodo } from "@/lib/referral/stats";
import { unreadMail } from "@/lib/mailbox";

export const metadata = { title: { default: "Admin", template: "%s · Kalavix Admin" }, robots: { index: false } };

/** Every /admin page except the full-screen template editor. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const full = user.role === "ADMIN";
  const [{ href, siteUrl }, todo, referrals] = await Promise.all([adminLinks(), creatorTodo(), full ? adminTodo() : null]);
  const all: AdminNavItem[] = [
    { href: "/admin", label: "Overview", icon: "LayoutDashboard" },
    { href: "/admin/templates", label: "Templates", icon: "LayoutTemplate", group: "Content" },
    { href: "/admin/creators/review", label: "Creator review", icon: "ClipboardCheck", group: "Content", count: todo.review },
    ...(full
      ? [
          { href: "/admin/catalog/categories", label: "Categories", icon: "Shapes", group: "Content" },
          { href: "/admin/catalog/festivals", label: "Festivals", icon: "CalendarHeart", group: "Content" },
          { href: "/admin/catalog/industries", label: "Industries", icon: "Store", group: "Content" },
          { href: "/admin/catalog/languages", label: "Languages", icon: "Languages", group: "Content" },
          { href: "/admin/catalog/licenses", label: "Licences", icon: "ScrollText", group: "Content" },
          { href: "/admin/messages", label: "Messages", icon: "Mail", group: "People & money", count: unreadMail() },
          { href: "/admin/users", label: "Users", icon: "Users", group: "People & money" },
          { href: "/admin/subscriptions", label: "Subscriptions", icon: "Crown", group: "People & money" },
          { href: "/admin/catalog/plans", label: "Plans & pricing", icon: "IndianRupee", group: "People & money" },
          { href: "/admin/catalog/creditPacks", label: "Credit packs", icon: "Coins", group: "People & money" },
          { href: "/admin/creators", label: "Creators", icon: "Palette", group: "People & money", count: todo.applications },
          { href: "/admin/creators/payouts", label: "Creator payouts", icon: "Wallet", group: "People & money", count: todo.payouts },
          { href: "/admin/referrals", label: "Referral & Affiliate", icon: "Gift", group: "People & money", count: referrals?.all },
          { href: "/admin/settings", label: "Settings", icon: "Settings", group: "System" },
        ]
      : []),
  ];
  const items = all.map((it) => ({ ...it, href: href(it.href) }));
  return (
    <div className="min-h-dvh bg-paper">
      <AdminNav items={items} siteUrl={siteUrl} user={{ name: user.name, email: user.email, role: user.role }} />
      <main className="transition-[padding] duration-200 lg:pl-[244px] lg:peer-data-[closed=true]:pl-[84px]">
        <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">{children}</div>
      </main>
    </div>
  );
}
