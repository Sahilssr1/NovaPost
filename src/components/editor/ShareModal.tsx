"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Download, Globe, Link2, Loader2, Lock, Mail, Send, Share2 } from "lucide-react";
import { api, cn } from "@/lib/client";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { captureThumbnail } from "./export";

type ShareState = { shared: boolean; url: string | null };

/**
 * Share a design: a view link (off = only you, on = anyone with the link can view and make their own copy),
 * copy link, send it to WhatsApp / Facebook / X / Telegram / email, or download the picture itself.
 */
export function ShareModal({ open, onClose, designId, title, beforeShare, onDownload }: { open: boolean; onClose: () => void; designId: string; title: string; beforeShare: () => Promise<void>; onDownload: () => void }) {
  const toast = useToast();
  const [state, setState] = useState<ShareState | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    api<ShareState>(`/api/designs/${designId}/share`).then(setState).catch(() => setState({ shared: false, url: null }));
  }, [open, designId]);

  /** Saves the latest version and its preview picture, then turns the link on or off. */
  const setShared = async (shared: boolean): Promise<ShareState | null> => {
    setBusy(true);
    try {
      if (shared) {
        await beforeShare();
        const dataUrl = await captureThumbnail(1080);
        if (dataUrl) await api(`/api/designs/${designId}/thumbnail`, { method: "POST", json: { dataUrl } }).catch(() => undefined);
      }
      const next = await api<ShareState>(`/api/designs/${designId}/share`, { method: "POST", json: { shared } });
      setState(next);
      return next;
    } catch (e) {
      toast.error(e);
      return null;
    } finally {
      setBusy(false);
    }
  };

  /** The link, turning sharing on first if needed (so a copied link always works). */
  const ensureLink = async (): Promise<string | null> => {
    if (state?.shared && state.url) return state.url;
    const next = await setShared(true);
    if (next?.url) toast.success("Anyone with the link can now view this design");
    return next?.url ?? null;
  };

  const copy = async () => {
    const url = await ensureLink();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy this link", url); // old browsers without clipboard access
      return;
    }
    setCopied(true);
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 2500);
  };

  const text = `${title} — made with Kalavix`;
  const targets: { id: string; label: string; icon: React.ReactNode; href?: (url: string) => string; native?: boolean }[] = [
    { id: "whatsapp", label: "WhatsApp", icon: <DynamicIcon name="WhatsApp" className="size-7" />, href: (u) => `https://wa.me/?text=${encodeURIComponent(`${text}\n${u}`)}` },
    { id: "facebook", label: "Facebook", icon: <DynamicIcon name="Facebook" className="size-7" />, href: (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
    { id: "x", label: "X", icon: <span className="grid size-7 place-items-center rounded-full bg-black text-sm font-bold text-white">X</span>, href: (u) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(u)}` },
    { id: "telegram", label: "Telegram", icon: <span className="grid size-7 place-items-center rounded-full bg-[#27A7E7] text-white"><Send className="size-3.5 -translate-x-px" /></span>, href: (u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(text)}` },
    { id: "email", label: "Email", icon: <span className="grid size-7 place-items-center rounded-full bg-ink/80 text-white"><Mail className="size-3.5" /></span>, href: (u) => `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n${u}`)}` },
    ...(canNativeShare ? [{ id: "more", label: "More apps", icon: <span className="grid size-7 place-items-center rounded-full bg-brand text-white"><Share2 className="size-3.5" /></span>, native: true }] : []),
  ];

  const openTarget = async (t: (typeof targets)[number]) => {
    // open the window straight away (inside the click), then point it at the link: pop-up blockers allow this
    const win = t.href && !t.href("").startsWith("mailto:") ? window.open("about:blank", "_blank") : null;
    const url = await ensureLink();
    if (!url) return win?.close();
    if (t.native) {
      navigator.share({ title, text, url }).catch(() => undefined);
      return;
    }
    const href = t.href!(url);
    if (win) win.location.href = href;
    else window.location.href = href;
  };

  const shared = !!state?.shared;
  return (
    <Modal open={open} onClose={onClose} title="Share">
      {!state ? (
        <div className="grid place-items-center py-10"><Loader2 className="size-5 animate-spin text-muted" /></div>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium">Who can open the link</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { on: false, icon: Lock, label: "Only you", note: "The link doesn't work for others" },
                { on: true, icon: Globe, label: "Anyone with the link", note: "Can view and make their own copy" },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  disabled={busy}
                  onClick={() => o.on !== shared && setShared(o.on)}
                  aria-pressed={o.on === shared}
                  className={cn("rounded-2xl p-3 text-left ring-1 transition disabled:opacity-60", o.on === shared ? "bg-brand/5 ring-2 ring-brand" : "ring-line hover:ring-ink/30")}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold"><o.icon className="size-4" /> {o.label}</span>
                  <span className="mt-0.5 block text-xs text-muted">{o.note}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <div className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line px-3 text-sm", !shared && "opacity-50")}>
              <Link2 className="size-4 shrink-0 text-muted" />
              <span className="truncate">{state.url ?? "Link appears once sharing is on"}</span>
            </div>
            <button type="button" onClick={copy} disabled={busy} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60">
              {busy ? <Loader2 className="size-4 animate-spin" /> : copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}
            </button>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Send the link</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {targets.map((t) => (
                <button key={t.id} type="button" disabled={busy} onClick={() => openTarget(t)} className="flex flex-col items-center gap-1.5 rounded-2xl py-2.5 text-xs font-medium transition hover:bg-ink/5 disabled:opacity-60">
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button type="button" onClick={onDownload} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 ring-line transition hover:ring-ink/30">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sun-soft text-[#8A5A00]"><Download className="size-4" /></span>
            <span>
              <span className="block text-sm font-semibold">Send the picture itself</span>
              <span className="block text-xs text-muted">Download it in full quality, then share it to WhatsApp, Status or Instagram</span>
            </span>
          </button>
        </div>
      )}
    </Modal>
  );
}
