import "server-only";
import { randomBytes } from "node:crypto";
import { ImapFlow, type SearchObject } from "imapflow";
import PostalMime, { type Address, type Attachment, type Email } from "postal-mime";
import { HttpError } from "./http-error";
import { withLock } from "./lock";
import { escapeHtml, sendPrepared } from "./mail";

/**
 * The support mailbox (support@…) inside Admin → Messages. Nothing is copied to our database: the mailbox itself keeps
 * what was read, answered and sent, so Admin and the mail provider's own webmail always show the same.
 *
 *   IMAP_HOST, IMAP_PORT (993), IMAP_USER, IMAP_PASS
 *   Left out, they come from the SMTP settings (smtp.hostinger.com → imap.hostinger.com, same mailbox and password).
 */

export type Folder = "inbox" | "sent";
export type MailRow = { uid: number; name: string; email: string; subject: string; date: string; unread: boolean; answered: boolean; files: boolean };

const MAX_BYTES = 30 * 1024 * 1024; // the largest email that is opened here

function config() {
  const host = process.env.IMAP_HOST || (process.env.SMTP_HOST?.startsWith("smtp.") ? process.env.SMTP_HOST.replace(/^smtp\./, "imap.") : "");
  return { host, port: Number(process.env.IMAP_PORT || 993), user: process.env.IMAP_USER || process.env.SMTP_USER || "", pass: process.env.IMAP_PASS || process.env.SMTP_PASS || "" };
}

export const mailboxConfigured = () => {
  const c = config();
  return !!(c.host && c.user && c.pass);
};
export const mailboxAddress = () => config().user;

type State = { client?: ImapFlow; idle?: NodeJS.Timeout; sent?: string; unread?: { n: number; at: number; busy: boolean } };
const g = globalThis as unknown as { __kxMailbox?: State };
const state = (g.__kxMailbox ??= {});

async function connect() {
  if (state.client?.usable) return state.client;
  if (!mailboxConfigured()) throw new HttpError(503, "The mailbox isn't connected yet.", "MAILBOX_OFF");
  const { host, port, user, pass } = config();
  const local = host === "127.0.0.1" || host === "localhost";
  const client = new ImapFlow({ host, port, secure: port === 993, ...(port === 993 || local ? {} : { doSTARTTLS: true }), auth: { user, pass }, logger: false, disableAutoIdle: true, connectionTimeout: 15_000, greetingTimeout: 10_000, socketTimeout: 60_000 });
  client.on("error", (e) => console.warn("[mailbox]", e.message)); // without a listener a dropped connection would stop the app
  try {
    await client.connect();
  } catch (e) {
    client.close();
    const refused = (e as { authenticationFailed?: boolean }).authenticationFailed;
    console.error("[mailbox] can't connect:", (e as Error).message);
    throw new HttpError(502, refused ? "The mailbox refused the login. Check the email password in the server settings." : "The mailbox didn't answer. Please try again in a minute.", "MAILBOX_DOWN");
  }
  state.client = client;
  state.sent = undefined; // looked up again on every new connection
  return client;
}

/** One request at a time on one shared connection, which closes itself after two quiet minutes. */
async function inFolder<T>(folder: Folder, fn: (c: ImapFlow) => Promise<T>): Promise<T> {
  return withLock("mailbox", async () => {
    clearTimeout(state.idle);
    const c = await connect();
    try {
      const lock = await c.getMailboxLock(folder === "sent" ? await sentPath(c) : "INBOX");
      try {
        return await fn(c);
      } finally {
        lock.release();
      }
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error("[mailbox]", (e as Error).message);
      c.close(); // start fresh next time
      throw new HttpError(502, "The mailbox didn't answer. Please try again.", "MAILBOX_DOWN");
    } finally {
      state.idle = setTimeout(() => void state.client?.logout().catch(() => undefined), 120_000);
      state.idle.unref();
    }
  });
}

async function sentPath(c: ImapFlow) {
  if (state.sent) return state.sent;
  const all = await c.list();
  const box = all.find((b) => b.specialUse === "\\Sent") ?? all.find((b) => /(^|[./])sent( (items|mail|messages))?$/i.test(b.path));
  return (state.sent = box?.path ?? "Sent");
}

export async function listMail(o: { folder: Folder; show: "all" | "unread" | "open"; q: string; page: number; size: number }) {
  return inFolder(o.folder, async (c) => {
    const query: SearchObject = {
      ...(o.show === "unread" ? { seen: false } : o.show === "open" ? { answered: false } : {}),
      ...(o.q ? { or: [{ from: o.q }, { to: o.q }, { subject: o.q }, { body: o.q }] } : {}),
    };
    const uids = ((await c.search(Object.keys(query).length ? query : { all: true }, { uid: true })) || []).sort((a, b) => b - a);
    const page = Math.min(o.page, Math.max(1, Math.ceil(uids.length / o.size)));
    const want = uids.slice((page - 1) * o.size, page * o.size);
    const got = want.length ? await c.fetchAll(want, { envelope: true, flags: true, internalDate: true, bodyStructure: true }, { uid: true }) : [];
    const items: MailRow[] = got.map((m) => {
      const who = (o.folder === "sent" ? m.envelope?.to : m.envelope?.from)?.[0];
      return {
        uid: m.uid,
        name: who?.name || who?.address || "Unknown sender",
        email: who?.address ?? "",
        subject: m.envelope?.subject || "(no subject)",
        date: new Date(m.internalDate ?? m.envelope?.date ?? 0).toISOString(),
        unread: !m.flags?.has("\\Seen"),
        answered: !!m.flags?.has("\\Answered"),
        files: hasFiles(m.bodyStructure),
      };
    });
    items.sort((a, b) => b.uid - a.uid);
    if (o.folder === "inbox") await countUnread(c);
    return { total: uids.length, page, items };
  });
}

type Part = { disposition?: string; childNodes?: Part[] };
const hasFiles = (p?: Part): boolean => !!p && (p.disposition?.toLowerCase() === "attachment" || !!p.childNodes?.some(hasFiles));

const boxes = (a: Address | Address[] | undefined) => (Array.isArray(a) ? a : a ? [a] : []).flatMap((x) => x.group ?? [x]).filter((x) => x.address?.includes("@"));

async function open(c: ImapFlow, uid: number) {
  const m = await c.fetchOne(String(uid), { source: { maxLength: MAX_BYTES }, flags: true, internalDate: true }, { uid: true });
  if (!m || !m.source) throw new HttpError(404, "This email is no longer in the mailbox.");
  const mail = await PostalMime.parse(m.source, { attachmentEncoding: "arraybuffer" });
  return { mail, flags: m.flags ?? new Set<string>(), date: new Date(m.internalDate ?? mail.date ?? 0).toISOString() };
}

const bytes = (a: Attachment) => (typeof a.content === "string" ? Buffer.from(a.content) : Buffer.from(a.content as ArrayBuffer));
const INLINE = /^image\/(png|jpe?g|gif|webp)$/i;

/** Opens one email and marks it as read. */
export async function readMail(folder: Folder, uid: number) {
  return inFolder(folder, async (c) => {
    const { mail, flags, date } = await open(c, uid);
    if (!flags.has("\\Seen")) {
      await c.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
      if (folder === "inbox") await countUnread(c);
    }
    const from = boxes(mail.from)[0];
    let room = 5 * 1024 * 1024; // pictures inside the text travel along, up to 5 MB
    const pictures: Record<string, string> = {};
    const files = mail.attachments.map((a, index) => {
      const b = bytes(a);
      const cid = a.contentId?.replace(/^<|>$/g, "");
      if (cid && INLINE.test(a.mimeType) && b.length <= room) {
        room -= b.length;
        pictures[cid] = `data:${a.mimeType};base64,${b.toString("base64")}`;
      }
      return { index, name: a.filename || "file", size: b.length, inline: !!cid && cid in pictures && !!mail.html?.includes(`cid:${cid}`) };
    });
    return {
      uid, date, files, pictures,
      from: { name: from?.name ?? "", email: from?.address ?? "" },
      to: boxes(mail.to).map((x) => x.address),
      replyTo: replyAddress(mail),
      subject: mail.subject || "(no subject)",
      html: mail.html ?? null,
      text: mail.text ?? "",
      answered: flags.has("\\Answered"),
    };
  });
}

const replyAddress = (m: Email) => (boxes(m.replyTo)[0] ?? boxes(m.from)[0])?.address ?? "";

export async function markUnread(uid: number) {
  await inFolder("inbox", async (c) => {
    await c.messageFlagsRemove(String(uid), ["\\Seen"], { uid: true });
    await countUnread(c);
  });
}

export async function mailFile(folder: Folder, uid: number, index: number) {
  return inFolder(folder, async (c) => {
    const a = (await open(c, uid)).mail.attachments[index];
    if (!a) throw new HttpError(404, "File not found");
    return { name: a.filename || "file", data: bytes(a) };
  });
}

const plain = (html: string) =>
  html.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, "").replace(/<(br|\/p|\/div|\/tr|\/h\d)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();

const done = new Map<string, number>(); // replies already sent, so the same one never goes out twice

/** Answers an email. The receiver always comes from the email itself, never from the browser. */
export async function replyMail(uid: number, body: string, key: string) {
  return withLock(`reply:${key}`, async () => {
    if (done.has(key)) return { savedInSent: true };
    const { mail, date } = await inFolder("inbox", (c) => open(c, uid));
    const to = replyAddress(mail);
    if (!to) throw new HttpError(400, "This email has no address to reply to.");
    if (to.toLowerCase() === mailboxAddress().toLowerCase()) throw new HttpError(400, "This email came from your own mailbox, so there is nobody to reply to.");

    const subject = /^re:/i.test(mail.subject ?? "") ? mail.subject! : `Re: ${mail.subject || "Your message to Kalavix"}`;
    const quoted = (mail.text || plain(mail.html ?? "")).slice(0, 10_000);
    const when = new Date(date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
    const intro = `On ${when}, ${boxes(mail.from)[0]?.name || to} wrote:`;
    const br = (s: string) => escapeHtml(s).replace(/\r?\n/g, "<br>");
    const raw = await sendPrepared({
      to,
      subject,
      text: `${body}\n\n${intro}\n${quoted.split(/\r?\n/).map((l) => `> ${l}`).join("\n")}\n`,
      html: `<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#101828">${br(body)}</div><br><div style="font-size:13px;color:#667085">${br(intro)}<blockquote style="margin:8px 0 0;padding-left:12px;border-left:3px solid #D0D5DD">${br(quoted)}</blockquote></div>`,
      messageId: `<${randomBytes(16).toString("hex")}@${mailboxAddress().split("@")[1]}>`,
      ...(mail.messageId ? { inReplyTo: mail.messageId, references: `${mail.references ?? ""} ${mail.messageId}`.trim() } : {}),
    });
    done.set(key, Date.now());
    for (const [k, at] of done) if (Date.now() - at > 3_600_000) done.delete(k);

    // the reply is out: a problem here must not look like it failed
    const savedInSent = await inFolder("inbox", async (c) => {
      await c.messageFlagsAdd(String(uid), ["\\Answered", "\\Seen"], { uid: true });
      return !!(await c.append(await sentPath(c), raw, ["\\Seen"]));
    }).catch(() => false);
    return { savedInSent };
  });
}

async function countUnread(c: ImapFlow) {
  const n = ((await c.search({ seen: false }, { uid: true })) || []).length;
  state.unread = { n, at: Date.now(), busy: false };
}

/** For the red number in the menu. Never waits for the mailbox: gives the last known number and looks again in the background. */
export function unreadMail(): number {
  if (!mailboxConfigured()) return 0;
  const u = (state.unread ??= { n: 0, at: 0, busy: false });
  if (!u.busy && Date.now() - u.at > 120_000) {
    u.busy = true;
    u.at = Date.now();
    void inFolder("inbox", countUnread).catch(() => undefined).finally(() => { if (state.unread) state.unread.busy = false; });
  }
  return u.n;
}
