import { stateName, type Billing } from "./billing";

/** Prices include 18% GST. The seller is in Bihar: customers there pay CGST + SGST, everybody else IGST. */
export const HOME_STATE = "10";

/** Everything printed on an invoice, saved with it, so an old invoice never changes. Amounts are in paise. */
export type InvoiceData = {
  number: string;
  date: string;
  seller: { brand: string; company: string; address: string; gstin: string; cin: string; pan: string; email: string; web: string };
  customer: { name: string; email: string } & Billing;
  mode: string;
  transaction: string;
  item: { title: string; detail: string; sac: string; period: string };
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  notes: string[];
};

/** Splits a price that includes GST. The parts always add up to the price. */
export function splitGst(total: number, state: string) {
  if (state === HOME_STATE) {
    const half = Math.round((total * 9) / 118);
    return { taxable: total - 2 * half, cgst: half, sgst: half, igst: 0 };
  }
  const igst = Math.round((total * 18) / 118);
  return { taxable: total - igst, cgst: 0, sgst: 0, igst };
}

/** "2026-27": India's financial year, April to March. `month` is "2026-12". */
export function financialYear(month: string) {
  const [y, m] = month.split("-").map(Number);
  const from = m >= 4 ? y : y - 1;
  return `${from}-${String((from + 1) % 100).padStart(2, "0")}`;
}
/** Numbers run on without gaps in each year. GST allows 16 characters, so the year gets shorter after 9,999. */
export const invoiceNumber = (year: string, seq: number) => (seq > 9999 ? `KLV/${year.slice(2)}/${seq}` : `KLV/${year}/${String(seq).padStart(3, "0")}`);

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function words(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  for (const [size, name] of [[1e7, "Crore"], [1e5, "Lakh"], [1e3, "Thousand"], [100, "Hundred"]] as const)
    if (n >= size) return `${words(Math.floor(n / size))} ${name}${n % size ? ` ${words(n % size)}` : ""}`;
  return "";
}
export function amountInWords(paise: number) {
  const rupees = Math.floor(paise / 100), rest = paise % 100;
  return `${rupees ? words(rupees) : "Zero"} Rupee${rupees === 1 ? "" : "s"}${rest ? ` and ${words(rest)} Paise` : ""} Only`;
}

/* ---------------- the page (A4, in points) ---------------- */

export const PAGE = { width: 595, height: 842 };
const NAVY = "#1E293B", BLUE = "#2563EB", GREY = "#64748B", TEXT = "#334155";
type Text = { t: string; x: number; y: number; size: number; bold?: boolean; italic?: boolean; color?: string; end?: boolean };

const money = (p: number) => `₹ ${(p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Rough line breaking: long names, addresses and emails must not run out of their column. */
function wrap(s: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (let w of s.split(/\s+/)) {
    while (w.length > max) {
      if (line) out.push(line);
      out.push(w.slice(0, max));
      line = "";
      w = w.slice(max);
    }
    if (line && line.length + 1 + w.length > max) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

/** The official Kalavix logo (mark + wordmark) as shapes, so it is sharp and needs no font. `y` is the foot of the letters. */
const logo = (x: number, y: number, scale: number) =>
  `<g transform="translate(${x} ${y}) scale(${scale})"><g transform="translate(0 -58.5) scale(0.1738) translate(-245 -170)" fill="#7955E9"><rect x="245" y="227" width="108" height="349" rx="8"/><path d="M353 325 L507 172 Q511 168 515 172 L583 240 Q587 244 583 248 L431 402 L588.5 558.5 L511.5 635.5 L353 478 Z"/><circle cx="550" cy="597" r="55" fill="#FF6B4A"/></g><g transform="translate(80.5 0)"><path fill="#101828" d="${LOGO_KALAVI}"/><path fill="#7955E9" d="${LOGO_X}"/></g></g>`;
const LOGO_KALAVI = "M25 0 14.4 -14.5V0H3.8V-45.9H14.4V-20.5L24.9 -34.6H38L23.6 -17.2L38.1 0ZM54.1 -35.1Q57.7 -35.1 60.5 -33.6Q63.2 -32.1 64.7 -29.7V-34.6H75.3V0H64.7V-4.9Q63.2 -2.5 60.4 -1Q57.7 0.5 54 0.5Q49.8 0.5 46.3 -1.7Q42.8 -3.9 40.8 -8Q38.8 -12 38.8 -17.4Q38.8 -22.7 40.8 -26.7Q42.8 -30.8 46.3 -32.9Q49.8 -35.1 54.1 -35.1ZM57.2 -25.9Q54 -25.9 51.8 -23.6Q49.6 -21.3 49.6 -17.4Q49.6 -13.4 51.8 -11.1Q54 -8.7 57.2 -8.7Q60.3 -8.7 62.5 -11Q64.7 -13.3 64.7 -17.3Q64.7 -21.3 62.5 -23.6Q60.3 -25.9 57.2 -25.9ZM92.4 -45.9V0H81.8V-45.9ZM112 -35.1Q115.6 -35.1 118.4 -33.6Q121.1 -32.1 122.6 -29.7V-34.6H133.2V0H122.6V-4.9Q121.1 -2.5 118.3 -1Q115.6 0.5 111.9 0.5Q107.7 0.5 104.2 -1.7Q100.8 -3.9 98.7 -8Q96.7 -12 96.7 -17.4Q96.7 -22.7 98.7 -26.7Q100.8 -30.8 104.2 -32.9Q107.7 -35.1 112 -35.1ZM115.1 -25.9Q111.9 -25.9 109.7 -23.6Q107.5 -21.3 107.5 -17.4Q107.5 -13.4 109.7 -11.1Q111.9 -8.7 115.1 -8.7Q118.2 -8.7 120.4 -11Q122.6 -13.3 122.6 -17.3Q122.6 -21.3 120.4 -23.6Q118.2 -25.9 115.1 -25.9ZM155.2 -9.9 162.8 -34.6H174L161.8 0H148.7L136.4 -34.6H147.7ZM176.3 -43.9Q176.3 -46.4 178 -48Q179.8 -49.7 182.6 -49.7Q185.3 -49.7 187.1 -48Q188.9 -46.4 188.9 -43.9Q188.9 -41.5 187.1 -39.8Q185.3 -38.2 182.6 -38.2Q179.8 -38.2 178 -39.8Q176.3 -41.5 176.3 -43.9ZM187.9 -34.6V0H177.3V-34.6Z";
const LOGO_X = "M214.8 0 208.1 -9.6 202.6 0H191.1L202.5 -17.7L190.8 -34.6H202.7L209.3 -25L214.9 -34.6H226.4L214.8 -17.2L226.7 0Z";

/** Draws the invoice: the texts (also used to make the PDF searchable) and the finished picture as SVG. */
export function drawInvoice(d: InvoiceData, refunded = false): { svg: string; texts: Text[] } {
  const texts: Text[] = [];
  const shapes: string[] = [];
  const put = (t: string, x: number, y: number, size: number, o: Partial<Text> = {}) => texts.push({ t, x, y, size, ...o });
  const box = (x: number, y: number, w: number, h: number, fill: string, r = 0) => shapes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`);
  const L = 42, R = 553;

  shapes.push(logo(L, 64, 0.41));
  put(`A Product of ${d.seller.company}`, L, 91, 9.5, { bold: true, color: NAVY });
  let y = 106;
  for (const l of [...wrap(d.seller.address, 62), `CIN: ${d.seller.cin}  |  PAN: ${d.seller.pan}`, `GSTIN: ${d.seller.gstin}`, `Email: ${d.seller.email}  |  Web: ${d.seller.web}`]) {
    put(l, L, y, 9, { color: GREY });
    y += 13;
  }
  put("TAX INVOICE", R, 64, 20, { bold: true, color: NAVY, end: true });
  box(R - (refunded ? 104 : 80), 74, refunded ? 104 : 80, 16, refunded ? "#FEE2E2" : "#DCFCE7", 3);
  put(refunded ? "STATUS: REFUNDED" : "STATUS: PAID", R - 6, 85.5, 9, { bold: true, color: refunded ? "#991B1B" : "#166534", end: true });
  put("Original for Recipient", R, 105, 9, { italic: true, color: GREY, end: true });
  y += 2;
  box(L, y, R - L, 2, BLUE);
  y += 16;

  // two columns: payment and customer
  const top = y;
  const column = (x: number, title: string, letters: number, rows: [string, string][]) => {
    let cy = top + 18;
    put(title, x, cy, 9, { bold: true, color: BLUE });
    cy += 18;
    for (const [k, v] of rows) {
      if (!v) continue;
      put(`${k}:`, x, cy, 9.2, { bold: true, color: NAVY });
      for (const l of wrap(v, letters)) {
        put(l, x + 88, cy, 9.2, { color: TEXT });
        cy += 13;
      }
      cy += 3;
    }
    return cy;
  };
  const c = d.customer;
  const bottom = Math.max(
    column(L + 10, "INVOICE & PAYMENT DETAILS", 34, [["Invoice Number", d.number], ["Invoice Date", d.date], ["Payment Mode", d.mode], ["Transaction ID", d.transaction], ["Place of Supply", `${stateName(c.state)} (State Code: ${c.state})`]]),
    column(306, "BILLED TO (CUSTOMER)", 27, [["Customer Name", c.name], ["Company Name", c.company], ["Email ID", c.email], ["Address / State", [c.address, `${stateName(c.state)}${c.pin ? ` – ${c.pin}` : ""}`].filter(Boolean).join(", ")], ["Customer GSTIN", c.gstin]]),
  );
  shapes.unshift(`<rect x="${L}" y="${top}" width="${R - L}" height="${bottom - top + 2}" fill="#F8FAFC"/>`);
  y = bottom + 20;

  // the one line that was bought
  const cols = { n: L + 10, title: L + 32, sac: 318, period: 378, amount: R - 10 };
  box(L, y, R - L, 24, NAVY);
  const head = { bold: true, color: "#FFFFFF" };
  put("#", cols.n, y + 15.5, 8.8, head);
  put("DESCRIPTION", cols.title, y + 15.5, 8.8, head);
  put("SAC", cols.sac, y + 15.5, 8.8, head);
  put("BILLING PERIOD", cols.period, y + 15.5, 8.8, head);
  put("AMOUNT (₹)", cols.amount, y + 15.5, 8.8, { ...head, end: true });
  y += 41;
  put("1", cols.n, y, 9.5, { color: NAVY });
  put(d.item.title, cols.title, y, 9.8, { bold: true, color: NAVY });
  put(d.item.detail, cols.title, y + 14, 8.8, { color: GREY });
  put(d.item.sac, cols.sac, y, 9.5, { color: NAVY });
  wrap(d.item.period, 16).forEach((l, i) => put(l, cols.period, y + i * 13, 9.5, { color: NAVY }));
  put(money(d.taxable).slice(2), cols.amount, y, 9.5, { color: NAVY, end: true });
  y += 30;
  box(L, y, R - L, 1, "#CBD5E1");
  y += 19;

  const sums: [string, number][] = [["Subtotal (Taxable Value)", d.taxable], ["Discount / Coupon", 0], ...(d.igst || !d.cgst ? ([["IGST (18%)", d.igst]] as [string, number][]) : ([["CGST (9%)", d.cgst], ["SGST (9%)", d.sgst]] as [string, number][]))];
  for (const [k, v] of sums) {
    put(k, 440, y, 9.5, { color: TEXT, end: true });
    put(money(v), cols.amount, y, 9.5, { color: NAVY, end: true });
    y += 19;
  }
  box(310, y - 8, R - 310, 27, NAVY);
  put("TOTAL PAID", 440, y + 9.5, 11, { ...head, end: true });
  put(money(d.total), cols.amount, y + 9.5, 11.5, { ...head, end: true });
  y += 48;
  put("Amount in Words:", L, y, 9.8, { bold: true, color: NAVY });
  put(amountInWords(d.total), L + 90, y, 9.8, { italic: true, color: NAVY });

  y += 30;
  put("NOTES", L, y, 9.5, { bold: true, color: BLUE });
  y += 16;
  for (const n of d.notes) {
    wrap(n, 108).forEach((l, i) => {
      put(i ? l : `•  ${l}`, i ? L + 9 : L, y, 8.8, { color: "#475569" });
      y += 12.5;
    });
    y += 3;
  }
  y = Math.max(y + 18, 740);
  box(L, y, R - L, 1, "#CBD5E1");
  const mid = PAGE.width / 2;
  const centre = (t: string, cy: number) => shapes.push(`<text x="${mid}" y="${cy}" font-size="9" font-style="italic" fill="${GREY}" text-anchor="middle">${esc(t)}</text>`);
  centre("This is a computer-generated invoice and does not require a physical signature.", y + 22);
  centre(`Thank you for choosing ${d.seller.brand}!`, y + 36);

  const body = texts.map((t) => `<text x="${t.x}" y="${t.y}" font-size="${t.size}" fill="${t.color ?? TEXT}"${t.bold ? ' font-weight="700"' : ""}${t.italic ? ' font-style="italic"' : ""}${t.end ? ' text-anchor="end"' : ""} xml:space="preserve">${esc(t.t)}</text>`).join("");
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.width} ${PAGE.height}" font-family="Calibri, Carlito, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Nirmala UI', 'Noto Sans Devanagari', sans-serif"><rect width="${PAGE.width}" height="${PAGE.height}" fill="#FFFFFF"/>${shapes.join("")}${body}</svg>`, texts };
}
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
