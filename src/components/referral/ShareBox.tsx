"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { referralText } from "@/lib/i18n-referral";
import type { Locale } from "@/lib/i18n";
import { inviteLink } from "@/lib/referral/rules";

const Telegram = () => (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#229ED9" /><path fill="#fff" d="M5.2 11.7l11.7-4.5c.5-.2 1 .1.8.9l-2 9.4c-.1.7-.5.8-1.1.5l-3-2.2-1.5 1.4c-.2.2-.3.3-.6.3l.2-3 5.500-5c.2-.2 0-.3-.4-.1l-6.800 4.300-2.900-.9c-.600-.2-.600-.600.1-.9z" /></svg>
);

/** Code, link and the ways to share it. On the dark card of the invite pages. */
export function ShareBox({ code, site, text, locale }: { code: string; site: string; text: string; locale: Locale }) {
  const t = referralText(locale);
  const toast = useToast();
  const [done, setDone] = useState<"code" | "link" | null>(null);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  const copy = async (what: "code" | "link", value: string, message?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(what);
      setTimeout(() => setDone(null), 2000);
      if (message) toast.success(message);
      return true;
    } catch {
      toast.info(t("copyFail"));
      return false;
    }
  };
  const link = inviteLink(site, code), enc = encodeURIComponent;
  const of = (channel: string) => inviteLink(site, code, channel);
  const btn = "inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/20 motion-reduce:transform-none";
  const row = "flex min-w-0 items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] py-1.5 pl-4 pr-1.5";
  const copyBtn = (what: "code" | "link", value: string) => (
    <button type="button" onClick={() => copy(what, value)} className="ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-sun px-3.5 text-sm font-bold text-ink transition hover:brightness-95">
      {done === what ? <Check className="size-4" /> : <Copy className="size-4" />} <span aria-live="polite">{t(done === what ? "copied" : "copy")}</span>
    </button>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className={row}>
          <div className="min-w-0"><p className="text-[11px] font-semibold text-white/60">{t("code.yours")}</p><p className="truncate font-mono text-base font-bold tracking-wider sm:text-lg">{code}</p></div>
          {copyBtn("code", code)}
        </div>
        <div className={row}>
          <div className="min-w-0"><p className="text-[11px] font-semibold text-white/60">{t("code.link")}</p><p className="select-all truncate text-sm font-semibold" title={link}>{link.replace(/^https?:\/\//, "")}</p></div>
          {copyBtn("link", of("copy"))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${enc(`${text} ${of("whatsapp")}`)}`} target="_blank" rel="noopener noreferrer" className={btn}><DynamicIcon name="WhatsApp" className="size-5" /> WhatsApp</a>
        <a href={`https://t.me/share/url?url=${enc(of("telegram"))}&text=${enc(text)}`} target="_blank" rel="noopener noreferrer" className={btn}><Telegram /> Telegram</a>
        <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc(of("facebook"))}`} target="_blank" rel="noopener noreferrer" className={btn}><DynamicIcon name="Facebook" className="size-5" /> Facebook</a>
        <button
          type="button"
          className={btn}
          onClick={() => {
            // Instagram has no share address, so the text is copied and Instagram opened (first, or the browser blocks the new tab)
            window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
            void copy("link", `${text} ${of("instagram")}`, t("share.insta"));
          }}
        >
          <DynamicIcon name="Instagram" className="size-5" /> Instagram
        </button>
        {canShare && <button type="button" className={cn(btn, "sm:hidden")} onClick={() => navigator.share({ title: "Kalavix", text, url: link }).catch(() => undefined)}><Share2 className="size-4" /> {t("share")}</button>}
      </div>
    </div>
  );
}
