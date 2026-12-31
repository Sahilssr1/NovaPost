"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, MailOpen, Paperclip, RefreshCw, Reply, Send } from "lucide-react";
import { api, cn } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Select, Textarea } from "@/components/ui/Field";
import { Pager, ScrollBox, SearchBox, useServerList } from "@/components/ui/Paged";
import { useToast } from "@/components/ui/Toast";
import type { Folder, MailRow } from "@/lib/mailbox";
import { dateTimeIN } from "./ui";

type Mail = {
  uid: number; date: string; subject: string; html: string | null; text: string; answered: boolean; replyTo: string; to: string[];
  from: { name: string; email: string }; files: { index: number; name: string; size: number; inline: boolean }[]; pictures: Record<string, string>;
  customer: { name: string; plan: string } | null;
};

const URL = "/api/admin/messages";
const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function MessagesAdmin() {
  const [folder, setFolder] = useState<Folder>("inbox");
  return <MailFolder key={folder} folder={folder} setFolder={setFolder} />; // a new list per folder, so they never mix
}

function MailFolder({ folder, setFolder }: { folder: Folder; setFolder: (f: Folder) => void }) {
  const router = useRouter();
  const [show, setShow] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const s = useServerList<MailRow>(`${URL}/list`, { folder, show });
  const [busy, setBusy] = useState(false);

  // back to the list: show what changed there, and the number in the menu
  const back = () => { setOpen(null); void s.load(); router.refresh(); };
  const refresh = async () => { setBusy(true); await s.load(); setBusy(false); router.refresh(); };

  return (
    <>
      {open !== null && <Reader key={`${folder}${open}`} folder={folder} uid={open} back={back} />}
      <section className={cn("min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card", open !== null && "hidden")}>
        <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
          <div role="group" aria-label="Folder" className="mr-auto inline-flex rounded-full border border-line bg-paper p-1">
            {(["inbox", "sent"] as const).map((f) => (
              <button key={f} type="button" aria-pressed={folder === f} onClick={() => setFolder(f)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold transition", folder === f ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")}>
                {f === "inbox" ? "Inbox" : "Sent"}
              </button>
            ))}
          </div>
          <SearchBox value={s.q} onChange={s.setQ} label="Search name, email or text" className="max-sm:order-last" />
          {folder === "inbox" && (
            <Select aria-label="Filter messages" value={show} onChange={(e) => { setShow(e.target.value); s.first(); }} className="!w-auto">
              <option value="all">All</option>
              <option value="unread">Unread</option>
              <option value="open">Not answered</option>
            </Select>
          )}
          <button type="button" onClick={refresh} disabled={busy} aria-label="Check for new messages" title="Check for new messages" className="grid size-11 place-items-center rounded-xl border border-line text-muted hover:bg-paper hover:text-ink disabled:opacity-50">
            <RefreshCw className={cn("size-4", busy && "animate-spin")} />
          </button>
        </div>
        <ScrollBox label={folder === "inbox" ? "Inbox" : "Sent messages"} resetKey={s.resetKey} className="border-t border-line">
          <ul className="divide-y divide-line">
            {!s.items && s.failed && <li className="px-5 py-12 text-center text-sm text-muted">The mailbox could not be opened. <button type="button" onClick={refresh} className="font-semibold text-brand hover:underline">Try again</button></li>}
            {!s.items && !s.failed && Array.from({ length: 5 }).map((_, i) => <li key={i} className="space-y-2 px-5 py-4"><div className="h-4 w-1/3 animate-pulse rounded bg-ink/5" /><div className="h-3 w-2/3 animate-pulse rounded bg-ink/5" /></li>)}
            {s.items?.length === 0 && <li className="px-5 py-12 text-center text-sm text-muted">{s.query || show !== "all" ? "Nothing found. Try another search or choose “All”." : "No messages yet."}</li>}
            {s.items?.map((m) => {
              const fresh = m.unread && folder === "inbox";
              return (
                <li key={m.uid}>
                  <button type="button" onClick={() => setOpen(m.uid)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-paper focus-visible:bg-paper focus-visible:outline-none sm:px-5">
                    <span className={cn("mt-2 size-2 shrink-0 rounded-full", fresh ? "bg-brand" : "bg-transparent")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={cn("truncate text-sm", fresh ? "font-bold" : "font-semibold")}>{folder === "sent" && "To: "}{m.name}</span>
                        <time dateTime={m.date} className="shrink-0 text-xs text-muted">{dateTimeIN(m.date)}</time>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={cn("min-w-0 flex-1 truncate text-sm", fresh ? "font-semibold text-ink" : "text-muted")}>{m.subject}</span>
                        {m.files && <Paperclip className="size-3.5 shrink-0 text-muted" aria-label="Has files" />}
                        {m.answered && <Answered />}
                      </span>
                      {fresh && <span className="sr-only">Unread</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ScrollBox>
        <Pager {...s.pager} className="border-t border-line p-3 sm:px-5" />
      </section>
    </>
  );
}

const Answered = () => <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E3F7EC] px-2 py-0.5 text-[11px] font-bold text-[#0F7B5C]"><Reply className="size-3" />Answered</span>;

function Reader({ folder, uid, back }: { folder: Folder; uid: number; back: () => void }) {
  const toast = useToast();
  const [mail, setMail] = useState<Mail | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [key] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join(""));
  const start = useRef("");
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    top.current?.scrollIntoView({ block: "nearest" });
    api<Mail>(URL, { method: "POST", json: { action: "read", folder, uid } }).then((m) => {
      if (!live) return;
      setMail(m);
      start.current = `Hi ${(m.customer?.name || m.from.name).split(" ")[0] || "there"},\n\n\n\nRegards,\nKalavix Support`;
      setText(start.current);
    }, (e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [folder, uid]);

  const written = text.trim() !== start.current.trim();
  const leave = () => { if (!written || busy || window.confirm("Leave without sending your reply?")) back(); };

  async function unread() {
    try {
      await api(URL, { method: "POST", json: { action: "unread", uid } });
      back();
    } catch (e) {
      toast.error(e);
    }
  }
  async function send() {
    setBusy(true);
    try {
      const r = await api<{ savedInSent: boolean }>(URL, { method: "POST", json: { action: "reply", uid, text, key } });
      toast.success(`Reply sent to ${mail!.replyTo}${r.savedInSent ? "" : ". The copy for your Sent folder could not be saved"}`);
      back();
    } catch (e) {
      toast.error(e);
      setBusy(false);
    }
  }

  const files = mail?.files.filter((f) => !f.inline) ?? [];
  return (
    <section ref={top} className="min-w-0 scroll-mt-28 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-line p-3 sm:px-5">
        <Button variant="ghost" size="sm" onClick={leave}><ArrowLeft className="size-4" />Back</Button>
        {mail && folder === "inbox" && <Button variant="outline" size="sm" onClick={unread}><MailOpen className="size-4" />Mark as unread</Button>}
      </div>
      {!mail ? (
        <p role={error ? "alert" : undefined} className="px-5 py-12 text-center text-sm text-muted">{error || "Opening the message…"}</p>
      ) : (
        <div className="space-y-5 p-4 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 break-words font-display text-xl font-bold">{mail.subject}</h2>
              {mail.answered && <Answered />}
            </div>
            <p className="mt-2 break-words text-sm"><b>{mail.from.name || mail.from.email}</b> <span className="text-muted">{mail.from.name && mail.from.email}</span></p>
            <p className="mt-0.5 break-words text-xs text-muted">To {mail.to.join(", ") || "—"} · {dateTimeIN(mail.date)}</p>
            {folder === "inbox" && <p className="mt-2 text-xs font-semibold text-muted">{mail.customer ? `Kalavix account: ${mail.customer.name} · ${mail.customer.plan} plan` : "No Kalavix account with this email address"}</p>}
          </div>
          <Body mail={mail} />
          {files.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Files">
              {files.map((f) => (
                <li key={f.index} className="min-w-0">
                  <a href={`${URL}/file?folder=${folder}&uid=${uid}&index=${f.index}`} download className="flex max-w-full items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold hover:bg-paper">
                    <Download className="size-4 shrink-0 text-muted" /><span className="truncate">{f.name}</span><span className="shrink-0 text-xs font-normal text-muted">{size(f.size)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {folder === "inbox" && mail.replyTo && (
            <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="space-y-3 border-t border-line pt-5">
              <label htmlFor="reply" className="block break-words text-sm font-semibold">Reply to {mail.replyTo}</label>
              {mail.replyTo.toLowerCase() !== mail.from.email.toLowerCase() && <p className="rounded-xl bg-[#FFF6D1] px-3.5 py-2.5 text-sm text-[#6B5200]">Your reply goes to a different address than the sender’s. Check that you know it.</p>}
              <Textarea id="reply" rows={9} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} />
              <div className="flex justify-end"><Button type="submit" loading={busy} disabled={!written}>{!busy && <Send className="size-4" />}Send reply</Button></div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Anyone can send us anything, so an email with a design is shown in a locked frame: no scripts, no forms, no access to
 * the admin page, and nothing loaded from the internet (senders use hidden pictures to see when a mail is opened).
 */
function Body({ mail }: { mail: Mail }) {
  const page = useMemo(() => (mail.html ? lockedPage(mail.html, mail.pictures) : null), [mail]);
  if (!page) return <ScrollBox label="Message" className="whitespace-pre-wrap break-words rounded-2xl bg-paper p-4 text-[15px] leading-relaxed sm:p-5">{mail.text.trim() || "(empty message)"}</ScrollBox>;
  return (
    <div>
      <iframe title="Message" srcDoc={page.html} sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" className={cn("w-full resize-y rounded-2xl border border-line bg-[#fff]", page.short ? "h-56" : "h-[min(60vh,34rem)]")} />
      {page.blocked && <p className="mt-1.5 text-xs text-muted">Pictures from the internet are not shown, so the sender can’t see that you opened this.</p>}
    </div>
  );
}

function lockedPage(html: string, pictures: Record<string, string>) {
  const doc = new DOMParser().parseFromString(html, "text/html"); // reads it without running or loading anything
  doc.querySelectorAll("script,meta,base,link,iframe,frame,object,embed,form,svg,math,template,noscript,input,button,select,textarea").forEach((el) => (el.tagName === "FORM" ? el.replaceWith(...el.childNodes) : el.remove()));
  let blocked = false;
  doc.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src") ?? "";
    const own = src.startsWith("cid:") ? pictures[decodeURIComponentSafe(src.slice(4))] : undefined;
    img.removeAttribute("srcset");
    if (own) img.setAttribute("src", own);
    else if (!src.startsWith("data:image/")) { blocked = true; img.remove(); }
  });
  doc.querySelectorAll("a,area").forEach((a) => {
    if (!/^(https?:|mailto:|tel:)/i.test((a.getAttribute("href") ?? "").trim())) a.removeAttribute("href");
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  });
  const css = "body{margin:16px;font-family:Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#101828;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}";
  return {
    blocked,
    short: (doc.body.textContent ?? "").trim().length < 400 && !doc.querySelector("img,table"),
    html: `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><meta name="color-scheme" content="light"><style>${css}</style>${Array.from(doc.head.querySelectorAll("style"), (s) => s.outerHTML).join("")}</head>${doc.body.outerHTML}</html>`,
  };
}

function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
