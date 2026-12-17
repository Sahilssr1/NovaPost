import { requireAdmin } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { ImportStudio } from "@/components/admin/ImportStudio";
import { loadTemplateOptions } from "@/lib/admin-template-options";

export const metadata = { title: "Import PSD / SVG" };

export default async function ImportTemplatePage() {
  await requireAdmin();
  const options = await loadTemplateOptions();
  return (
    <>
      <PageHead title="Import a design" sub="Turn a Photoshop (.psd) or CorelDRAW / Illustrator (.svg) file into an editable template. Text stays editable; pictures and artwork come in as layers." />
      <ImportStudio options={options} />
    </>
  );
}
