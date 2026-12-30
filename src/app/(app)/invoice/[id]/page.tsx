import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ensureInvoice } from "@/lib/invoice";
import type { InvoiceData } from "@/lib/invoice-doc";
import { getLocale } from "@/lib/locale";
import { InvoiceView } from "@/components/billing/InvoiceView";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };
export const dynamic = "force-dynamic";

/** `id` is the payment's id. People only see their own invoices. */
export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/invoice/${id}`);
  const payment = await prisma.payment.findFirst({ where: { id, userId: user.id }, select: { id: true, status: true, packId: true } });
  const invoice = payment && (await ensureInvoice(payment.id));
  if (!invoice) notFound();
  return <InvoiceView data={invoice.data as InvoiceData} refunded={payment.status === "REFUNDED"} paid={(await searchParams).paid === "1"} back={payment.packId ? "/dashboard/credits" : "/dashboard/subscription"} locale={await getLocale()} />;
}
