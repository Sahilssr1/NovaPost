import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { TemplatesManager } from "@/components/admin/TemplatesManager";
import { loadTemplateOptions } from "@/lib/admin-template-options";

export const metadata = { title: "Templates" };

export default async function AdminTemplatesPage() {
  const user = await requireAdmin();
  const options = await loadTemplateOptions();
  return (
    <>
      <PageHead title="Templates" sub="Everything users can start from. Drafts are only visible to staff." />
      <Suspense>
        <TemplatesManager options={options} canDelete={user.role === "ADMIN"} />
      </Suspense>
    </>
  );
}
