import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFullAdmin } from "@/lib/auth";
import type { InvoiceData } from "@/lib/invoice-doc";
import { InvoiceView } from "@/components/billing/InvoiceView";

export const metadata = { title: "Invoice" };
export const dynamic = "force-dynamic";

export default async function AdminInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireFullAdmin();
  const invoice = await prisma.invoice.findUnique({ where: { paymentId: (await params).id }, include: { payment: { select: { status: true } } } });
  if (!invoice) notFound();
  return <InvoiceView data={invoice.data as InvoiceData} refunded={invoice.payment.status === "REFUNDED"} locale="en" />;
}
