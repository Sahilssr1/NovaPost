import { prisma } from "@/lib/db";
import { requireFullAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { UsersManager } from "@/components/admin/UsersManager";

export const metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const me = await requireFullAdmin();
  const plans = await prisma.plan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { code: true, name: true } });
  return (
    <>
      <PageHead title="Users" sub="Everyone who has signed up. Change roles, suspend accounts or give a plan." />
      <UsersManager meId={me.id} plans={plans} />
    </>
  );
}
