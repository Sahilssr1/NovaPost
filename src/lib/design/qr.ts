/**
 * QR codes in designs. A QR is an image element whose `src` is a crisp SVG
 * data URI and whose `qr` field remembers what it encodes, so it can be edited.
 */
export const QR_KINDS = ["upi", "whatsapp", "link", "phone", "text"] as const;
export type QrKind = (typeof QR_KINDS)[number];
export type QrSpec = { kind: QrKind; fields: Record<string, string>; fg: string; bg: string };

export const QR_KIND_INFO: Record<QrKind, { label: string; hint: string }> = {
  upi: { label: "UPI payment", hint: "Customers scan to pay you in any UPI app" },
  whatsapp: { label: "WhatsApp chat", hint: "Opens a WhatsApp chat with you" },
  link: { label: "Website link", hint: "Opens a website, menu or Google review page" },
  phone: { label: "Phone call", hint: "Calls your number" },
  text: { label: "Plain text", hint: "Any text" },
};

const digits = (s: string) => (s || "").replace(/\D/g, "");
/** Indian numbers: 10 digits get +91; longer numbers are kept as typed. */
const intlPhone = (s: string) => {
  const d = digits(s);
  if (d.length === 10) return `91${d}`;
  if (d.length === 11 && d.startsWith("0")) return `91${d.slice(1)}`;
  return d;
};
export const isUpiId = (s: string) => /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.]{1,63}$/.test(s.trim());

/** What the QR encodes, or an error message to show instead. */
export function qrPayload(spec: Pick<QrSpec, "kind" | "fields">): { data: string } | { error: string } {
  const f = spec.fields;
  switch (spec.kind) {
    case "upi": {
      const pa = (f.upi || "").trim();
      if (!isUpiId(pa)) return { error: "Enter a UPI ID like yourname@okaxis" };
      const p = new URLSearchParams({ pa });
      if (f.name?.trim()) p.set("pn", f.name.trim().slice(0, 60));
      const am = Number(f.amount);
      if (f.amount && (!Number.isFinite(am) || am <= 0 || am > 100000)) return { error: "Amount should be between ₹1 and ₹1,00,000" };
      if (f.amount) p.set("am", am.toFixed(2));
      p.set("cu", "INR");
      if (f.note?.trim()) p.set("tn", f.note.trim().slice(0, 60));
      // NPCI-style: the VPA keeps its plain "@" (some UPI apps reject "%40")
      return { data: `upi://pay?${p.toString().replace(/\+/g, "%20").replace(/^pa=([^&]*)/, (_, v: string) => `pa=${v.replace(/%40/gi, "@")}`)}` };
    }
    case "whatsapp": {
      const n = intlPhone(f.phone);
      if (n.length < 10 || n.length > 15) return { error: "Enter a WhatsApp number" };
      const msg = f.message?.trim();
      return { data: `https://wa.me/${n}${msg ? `?text=${encodeURIComponent(msg)}` : ""}` };
    }
    case "phone": {
      const n = intlPhone(f.phone);
      if (n.length < 10 || n.length > 15) return { error: "Enter a phone number" };
      return { data: `tel:+${n}` };
    }
    case "link": {
      let u = (f.url || "").trim();
      if (!u) return { error: "Enter a website address" };
      if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
      try {
        const url = new URL(u);
        if (!url.hostname.includes(".")) throw new Error();
        return { data: url.toString() };
      } catch {
        return { error: "That doesn't look like a website address" };
      }
    }
    case "text": {
      const t = (f.text || "").trim();
      if (!t) return { error: "Enter some text" };
      return { data: t.slice(0, 900) };
    }
  }
}

/** Encoded while a QR isn't filled in yet, so an unfinished code never points anywhere. */
export const QR_PLACEHOLDER = "This QR code isn't set up yet. Open the design in Kalavix and fill in its details.";

/** True when every QR code in the elements is filled in correctly. */
export function unfinishedQrs(elements: { type: string; qr?: Pick<QrSpec, "kind" | "fields"> }[]): number {
  return elements.filter((e) => e.type === "image" && e.qr && !("data" in qrPayload(e.qr))).length;
}

/** SVG data URI for a QR (async: the encoder is loaded on demand). */
export async function qrDataUri(data: string, fg: string, bg: string): Promise<string> {
  const QR = (await import("qrcode")).default;
  const raw = await QR.toString(data, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: fg, light: bg } });
  // give the SVG a real square size: without it browsers treat it as 300×150 and the canvas crops it
  const svg = raw.replace(/<svg\b(?![^>]*\bwidth=)/, '<svg width="1024" height="1024"');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Dark-on-light with enough contrast for phone cameras. */
export function qrContrastOk(fg: string, bg: string) {
  const lum = (hex: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return 0.5;
    const n = parseInt(m[1], 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const a = lum(fg), b = lum(bg);
  return b > a && (b + 0.05) / (a + 0.05) >= 4;
}
