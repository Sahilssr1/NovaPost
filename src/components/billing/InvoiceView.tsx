"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Download } from "lucide-react";
import { drawInvoice, PAGE, type InvoiceData } from "@/lib/invoice-doc";
import { accountText } from "@/lib/i18n-account";
import type { Locale } from "@/lib/i18n";
import { formatINR } from "@/lib/client";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

/** The invoice as a real A4 PDF: a sharp picture (any language prints right) with invisible words on top, so it can be searched and copied. */
async function savePdf(data: InvoiceData, refunded: boolean) {
  const { svg, texts } = drawInvoice(data, refunded);
  const scale = 3;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace("<svg ", `<svg width="${PAGE.width * scale}" height="${PAGE.height * scale}" `))}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = PAGE.width * scale;
  canvas.height = PAGE.height * scale;
  const g = canvas.getContext("2d")!;
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: [PAGE.width, PAGE.height], compress: true });
  pdf.setProperties({ title: `Invoice ${data.number}`, author: data.seller.company });
  pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, PAGE.width, PAGE.height, undefined, "FAST");
  pdf.setFont("helvetica");
  for (const t of texts) {
    const plain = t.t.replace(/₹/g, "Rs.").replace(/[–—]/g, "-").replace(/•/g, "-");
    if (/[^\x20-\x7E]/.test(plain)) continue; // the built-in font can't write other scripts
    pdf.setFontSize(t.size);
    pdf.text(plain, t.x, t.y, { align: t.end ? "right" : "left", renderingMode: "invisible" });
  }
  pdf.save(`Kalavix-Invoice-${data.number.replace(/\//g, "-")}.pdf`);
}

export function InvoiceView({ data, refunded, paid, back, locale }: { data: InvoiceData; refunded: boolean; paid?: boolean; back?: string; locale: Locale }) {
  const t = accountText(locale);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const svg = useMemo(() => drawInvoice(data, refunded).svg, [data, refunded]);
  const download = async () => {
    setBusy(true);
    try {
      await savePdf(data, refunded);
    } catch {
      toast.error({ message: t("inv.failed") });
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
      {paid && !refunded && (
        <div className="mb-6 flex items-start gap-3 rounded-3xl bg-mint-soft p-5 text-[#0F6B4F]">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0" />
          <div>
            <h1 className="font-display text-xl font-extrabold">{t("inv.thanks")}</h1>
            <p className="text-sm">{t("inv.received", { amount: formatINR(data.total) })}</p>
          </div>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {back ? <Link href={back} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("inv.back")}</Link> : <span className="font-semibold">{data.number}</span>}
        <span className="flex gap-2">
          <Button onClick={download} loading={busy}><Download className="size-4" /> {t("inv.download")}</Button>
          {paid && <ButtonLink href="/create" variant="outline">{t("inv.start")}</ButtonLink>}
        </span>
      </div>
      {/* our own drawing; every value in it is escaped by drawInvoice */}
      <div className="overflow-hidden rounded-xl bg-[#fff] shadow-card ring-1 ring-line [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
    </main>
  );
}
