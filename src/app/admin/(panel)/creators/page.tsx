import { requireFullAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { CreatorsAdmin } from "@/components/admin/CreatorsAdmin";

export const metadata = { title: "Creators" };

export default async function AdminCreatorsPage() {
  await requireFullAdmin();
  return (
    <>
      <PageHead title="Creators" sub="Approve creator applications and set what creators earn per download." />
      <CreatorsAdmin />
    </>
  );
}
