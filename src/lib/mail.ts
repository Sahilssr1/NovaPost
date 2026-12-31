import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { HttpError } from "./http-error";

/**
 * Outgoing email over SMTP (Hostinger, Zoho, Resend, Brevo, Gmail …).
 *
 *   SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASS
 *   MAIL_FROM   e.g. "Kalavix <support@kalavix.in>" (defaults to SMTP_USER)
 *
 * Without SMTP settings, development prints the email to the server console;
 * production logs a warning and skips sending.
 */
let transport: Transporter | null = null;

export const mailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT || 465);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && process.env.SMTP_HOST !== "127.0.0.1", // this computer: local tests only
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return transport;
}

export type Mail = { replyTo?: string; to: string; subject: string; text: string; html: string };

export async function sendMail(m: Mail): Promise<boolean> {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[mail] (not sent: SMTP not configured)\nTo: ${m.to}\nSubject: ${m.subject}\n\n${m.text}\n`);
    } else {
      console.warn(`[mail] SMTP not configured; skipped "${m.subject}"`);
    }
    return false;
  }
  try {
    await getTransport().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text, html: m.html });
    return true;
  } catch (err) {
    console.error("[mail] send failed:", (err as Error).message);
    return false;
  }
}

/** Sends one email and gives back exactly what was sent, to keep a copy in the mailbox. Throws when it couldn't be sent. */
export async function sendPrepared(m: Mail & { messageId: string; inReplyTo?: string; references?: string }): Promise<Buffer> {
  if (!mailConfigured()) throw new HttpError(503, "Sending email isn't set up on this server.", "MAIL_OFF");
  const from = process.env.MAIL_FROM || process.env.SMTP_USER!;
  const built = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" }).sendMail({ ...m, from, disableFileAccess: true, disableUrlAccess: true });
  const raw = built.message as Buffer;
  try {
    await getTransport().sendMail({ envelope: { from: process.env.SMTP_USER!, to: m.to }, raw });
  } catch (err) {
    console.error("[mail] reply failed:", (err as Error).message);
    throw new HttpError(502, "The email could not be sent. Please try again in a minute.", "MAIL_FAILED");
  }
  return raw;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Simple branded email layout that renders well in Gmail and on phones. */
export function emailLayout({ heading, intro, button, after }: { heading: string; intro: string; button?: { label: string; url: string }; after?: string }) {
  const btn = button
    ? `<tr><td style="padding:8px 0 24px"><a href="${esc(button.url)}" style="display:inline-block;background:#7955E9;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:999px;font-size:16px">${esc(button.label)}</a></td></tr>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F4F2FB;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#101828">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F2FB;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:linear-gradient(120deg,#4A2FC0,#7955E9);padding:22px 28px;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.3px">Kalavix</td></tr>
<tr><td style="padding:28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font-size:22px;font-weight:800;padding-bottom:10px">${esc(heading)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;color:#344054;padding-bottom:18px">${intro}</td></tr>
${btn}
${after ? `<tr><td style="font-size:13px;line-height:1.6;color:#5F6B7A">${after}</td></tr>` : ""}
</table></td></tr>
<tr><td style="padding:16px 28px;background:#F8FAFC;font-size:12px;color:#98A2B3">Kalavix · Design posts, festival wishes &amp; business creatives</td></tr>
</table></td></tr></table></body></html>`;
}
export { esc as escapeHtml };
