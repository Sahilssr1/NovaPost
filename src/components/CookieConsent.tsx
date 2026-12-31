"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** The visitor's cookie choice, kept on this device: { v: notice version, analytics: true/false, at: time }. */
const KEY = "kx-cookies";
const VERSION = 1;
/** After a year we ask again. */
const VALID_MS = 365 * 86_400_000;
/** Opens the bar again (the "Cookie settings" links send it). */
export const COOKIE_SETTINGS_EVENT = "kx:cookie-settings";

const TEXT = {
  en: {
    title: "Cookies on Kalavix",
    body: "We use necessary cookies to keep you logged in. With your OK, Google Analytics also shows us which pages people find useful. No ads.",
    more: "Cookie Policy",
    reject: "Reject", accept: "Accept", manage: "Choose", save: "Save my choice",
    need: "Necessary", needSub: "Log-in, language, light or dark look. Always on.",
    stats: "Visit statistics", statsSub: "Google Analytics: pages opened, type of device, rough area.",
  },
  hi: {
    title: "Kalavix पर कुकीज़",
    body: "आपको लॉग-इन रखने के लिए हम ज़रूरी कुकीज़ इस्तेमाल करते हैं। आपकी अनुमति हो तो Google Analytics से यह भी दिखता है कि कौन-से पेज काम आते हैं। कोई विज्ञापन नहीं।",
    more: "कुकी पॉलिसी",
    reject: "मना करें", accept: "स्वीकार करें", manage: "चुनें", save: "मेरी पसंद सेव करें",
    need: "ज़रूरी", needSub: "लॉग-इन, भाषा, लाइट या डार्क लुक। हमेशा चालू।",
    stats: "विज़िट के आँकड़े", statsSub: "Google Analytics: खुले पेज, डिवाइस का प्रकार, मोटा-मोटा इलाका।",
  },
};

/** true = statistics allowed, false = refused, null = not asked yet (or more than a year ago). */
function readChoice(): boolean | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === "yes" || raw === "no") return raw === "yes"; // saved before 2027
    const c = JSON.parse(raw ?? "null") as { v?: number; analytics?: boolean; at?: number } | null;
    return c?.v === VERSION && typeof c.analytics === "boolean" && Date.now() - (c.at ?? 0) < VALID_MS ? c.analytics : null;
  } catch {
    return null;
  }
}

/** Adds Google Analytics to the page (once). */
function loadAnalytics(id: string) {
  const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };
  w[`ga-disable-${id}`] = false;
  if (document.getElementById("kx-ga")) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    (w.dataLayer as unknown[]).push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", id, { anonymize_ip: true });
  const s = document.createElement("script");
  s.id = "kx-ga";
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

/** Stops Google Analytics on this page and removes its cookies (after "Reject" on a later visit). */
function stopAnalytics(id: string) {
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = true;
  const host = location.hostname;
  const domains = ["", host, `.${host}`, `.${host.split(".").slice(-2).join(".")}`];
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0].trim();
    if (!/^_ga/.test(name)) continue;
    for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
  }
}

/**
 * Small cookie bar. Google Analytics loads only after the visitor allows it; Reject and Accept look the same and take one
 * tap each. The choice can be changed from "Cookie settings" (footer, Cookie Policy, Settings).
 */
export function CookieConsent({ gaId, locale }: { gaId: string; locale: "en" | "hi" }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(false);
  const [stats, setStats] = useState(false);
  const t = TEXT[locale];

  useEffect(() => {
    const choice = readChoice();
    if (choice) loadAnalytics(gaId);
    if (choice === null) setOpen(true);
    const reopen = () => {
      setStats(readChoice() === true);
      setDetail(true);
      setOpen(true);
    };
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen);
  }, [gaId]);

  const choose = (analytics: boolean) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: VERSION, analytics, at: Date.now() }));
    } catch {
      /* private mode: the choice lasts for this visit */
    }
    if (analytics) loadAnalytics(gaId);
    else stopAnalytics(gaId);
    setOpen(false);
    setDetail(false);
  };

  if (!open) return null;
  const button = "flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110";
  return (
    <div
      role="dialog"
      aria-label={t.title}
      lang={locale}
      className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-md rounded-2xl border border-line bg-white p-4 shadow-[0_20px_60px_-15px_rgba(20,16,60,0.35)] sm:left-4 sm:right-auto sm:mx-0"
    >
      <p className="text-sm font-bold">🍪 {t.title}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        {t.body}{" "}
        <Link href="/cookie-policy" className="font-semibold text-brand underline-offset-2 hover:underline">
          {t.more}
        </Link>
      </p>
      {detail && (
        <div className="mt-3 divide-y divide-line rounded-xl border border-line px-3 text-[13px]">
          {[{ name: t.need, sub: t.needSub, on: true, fixed: true }, { name: t.stats, sub: t.statsSub, on: stats, fixed: false }].map((o) => (
            <label key={o.name} className="flex items-start gap-3 py-2.5">
              <input type="checkbox" checked={o.on} disabled={o.fixed} onChange={(e) => setStats(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#7955E9]" />
              <span><b className="block">{o.name}</b><span className="text-muted">{o.sub}</span></span>
            </label>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        {detail ? (
          <button type="button" onClick={() => choose(stats)} className={button}>{t.save}</button>
        ) : (
          <>
            <button type="button" onClick={() => choose(false)} className={button}>{t.reject}</button>
            <button type="button" onClick={() => choose(true)} className={button}>{t.accept}</button>
            <button type="button" onClick={() => setDetail(true)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-muted hover:text-ink">{t.manage}</button>
          </>
        )}
      </div>
    </div>
  );
}

/** A "Cookie settings" link that opens the cookie bar again. */
export function CookieSettingsLink({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))} className={className}>
      {children ?? "Cookie settings"}
    </button>
  );
}
