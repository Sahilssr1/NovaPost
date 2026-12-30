import "server-only";
import { prisma } from "./db";
import { billingSchema, type Billing } from "./billing";
import { businessInfo } from "./business";
import { brandedEmail, emailButton } from "./email-brand";
import { formatIndia, indiaMonth } from "./india-time";
import { financialYear, HOME_STATE, invoiceNumber, splitGst, type InvoiceData } from "./invoice-doc";
import { withLock } from "./lock";
import { escapeHtml, sendMail } from "./mail";
import { formatINR } from "./plans";
import { appUrl } from "./site-url";

/** The company behind Kalavix. Only the city is printed: the owner doesn't want the office address on invoices. */
function seller(): InvoiceData["seller"] {
  const b = businessInfo();
  return {
    brand: "Kalavix",
    company: "Spark Fusion Technologies Pvt. Ltd.",
    address: "Patna, Bihar – 800001",
    gstin: "10ABPCS9934E1Z5",
    cin: "U62020BR2025PTC075348",
    pan: "ABPCS9934E",
    email: b.email || "support@kalavix.in",
    web: appUrl().replace(/^https?:\/\//, ""),
  };
}

export async function getBilling(userId: string): Promise<Billing | null> {
  const p = await prisma.userProfile.findUnique({ where: { userId }, select: { billing: true } });
  const r = billingSchema.safeParse(p?.billing);
  return r.success ? r.data : null;
}

const MODES: Record<string, string> = { upi: "UPI", card: "Card", netbanking: "NetBanking", wallet: "Wallet", emi: "EMI", paylater: "Pay Later" };
/** How the customer paid, asked from Razorpay. When it doesn't answer, the invoice just says "Online". */
async function paymentMode(id: string): Promise<string> {
  try {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(4000) });
    const method = res.ok ? ((await res.json()) as { method?: string }).method : undefined;
    return (method && MODES[method]) || "Online (Razorpay)";
  } catch {
    return "Online (Razorpay)";
  }
}

const day = (d: Date) => formatIndia(d, { day: "2-digit", month: "short", year: "numeric" });

/** The invoice of a payment; made now if it doesn't exist yet. Null for payments that were never paid (or are older than invoices). */
export async function ensureInvoice(paymentId: string) {
  const have = await prisma.invoice.findUnique({ where: { paymentId } });
  if (have) return have;
  const first = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!first?.paidAt || !first.razorpayPaymentId || first.status !== "PAID") return null;
  const mode = await paymentMode(first.razorpayPaymentId);
  // one at a time: the numbers must run on without gaps, and the browser and Razorpay both report the same payment
  const made = await withLock("invoice", async () => {
    const again = await prisma.invoice.findUnique({ where: { paymentId } });
    if (again) return { invoice: again, fresh: false };
    const p = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { plan: true, user: true } });
    const billing = (await getBilling(p.userId)) ?? { state: HOME_STATE, company: "", gstin: "", address: "", pin: "" };
    const now = new Date();
    const year = financialYear(indiaMonth(now));
    const last = await prisma.invoice.findFirst({ where: { year }, orderBy: { seq: "desc" }, select: { seq: true } });
    const seq = (last?.seq ?? 0) + 1;
    const from = seller();
    const yearly = p.interval === "YEARLY";
    // the last paid day, not the moment after it
    const until = p.periodEnd ? new Date(p.periodEnd.getTime() - 86_400_000) : null;
    const data: InvoiceData = {
      number: invoiceNumber(year, seq),
      date: day(now),
      seller: from,
      customer: { name: p.user.name, email: p.user.email, ...billing },
      mode,
      transaction: p.razorpayPaymentId ?? p.razorpayOrderId,
      item: p.plan
        ? { title: `Kalavix ${p.plan.name} Membership`, detail: `(${yearly ? "1 year" : "1 month"} – Digital Design & Templates)`, sac: "998431", period: p.periodStart && until ? `${day(p.periodStart)} to ${day(until)}` : yearly ? "1 year" : "1 month" }
        : { title: `Kalavix Credits – ${p.credits.toLocaleString("en-IN")} credits`, detail: "(Recharge – Digital Design & Templates)", sac: "998431", period: "One-time" },
      ...splitGst(p.amountPaise, billing.state),
      total: p.amountPaise,
      notes: [
        p.plan ? `Valid until ${until ? day(until) : "the end of the paid time"}. This is a one-time payment: the membership does not renew by itself and nothing is charged automatically.` : "One-time recharge. Credits you buy never expire.",
        billing.state === HOME_STATE ? "GST: 9% CGST + 9% SGST, because the place of supply is Bihar. The price includes GST." : "GST: 18% IGST, because the place of supply is outside Bihar. The price includes GST.",
        `Support: for any billing question or refund request, write to ${from.email} with your invoice number.`,
      ],
    };
    return { invoice: await prisma.invoice.create({ data: { paymentId, userId: p.userId, number: data.number, year, seq, data } }), fresh: true };
  });
  if (made.fresh) void mailInvoice(paymentId, made.invoice.data as InvoiceData);
  return made.invoice;
}

async function mailInvoice(paymentId: string, d: InvoiceData) {
  const url = `${appUrl()}/invoice/${paymentId}`;
  const p = (s: string) => `<p style="font-size:15px;line-height:1.6;margin:0 0 14px">${s}</p>`;
  await sendMail({
    to: d.customer.email,
    subject: `Your Kalavix invoice ${d.number}`,
    text: `Hello ${d.customer.name},\n\nWe received your payment of ${formatINR(d.total)} for ${d.item.title}.\nInvoice: ${d.number}\n\nSee and download it here: ${url}\n\nThank you for choosing Kalavix!`,
    html: brandedEmail({
      to: d.customer.email,
      preheader: `We received your payment of ${formatINR(d.total)}.`,
      body: `<p style="font-size:22px;font-weight:bold;color:#101828;margin:0 0 12px">Payment received</p>${p(`Hello ${escapeHtml(d.customer.name)},`)}${p(`We received your payment of <b>${escapeHtml(formatINR(d.total))}</b> for ${escapeHtml(d.item.title)}. Your tax invoice <b>${escapeHtml(d.number)}</b> is ready.`)}${emailButton("Open my invoice", url)}<p style="font-size:13px;color:#667085;margin:18px 0 0">You can also find it under Subscription → Payment history.</p>`,
    }),
  });
}

/** Account deleted: invoices stay (tax law), but private customers' names and addresses go. A company with a GSTIN keeps its invoice as issued. */
export async function forgetInvoiceNames(userId: string) {
  for (const i of await prisma.invoice.findMany({ where: { userId } })) {
    const d = i.data as InvoiceData;
    const customer = d.customer.gstin ? { ...d.customer, name: "Deleted user", email: "" } : { ...d.customer, name: "Deleted user", email: "", company: "", address: "", pin: "" };
    await prisma.invoice.update({ where: { id: i.id }, data: { data: { ...d, customer } } });
  }
}
