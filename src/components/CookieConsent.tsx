"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

/** The visitor's cookie choice, kept on this device. "yes" = Google Analytics allowed. */
const KEY = "kx-cookies";
/** Opens the banner again (the "Cookie settings" links send it). */
export const COOKIE_SETTINGS_EVENT = "kx:cookie-settings";

const TEXT = {
  en: {
    title: "Cookies on Kalavix",
    body: "We use cookies to keep you logged in. With your OK, we also use Google Analytics to see which pages people find useful. No ads.",
    more: "Privacy Policy",
    reject: "Reject",
    accept: "Accept",
  },
  hi: {
    title: "Kalavix पर कुकीज़",
    body: "हम आपको लॉग-इन रखने के लिए कुकीज़ इस्तेमाल करते हैं। आपकी अनुमति हो तो हम Google Analytics से यह भी देखते हैं कि कौन-से पेज काम आते हैं। कोई विज्ञापन नहीं।",
    more: "गोपनीयता नीति",
    reject: "मना करें",
    accept: "स्वीकार करें",
  },
};

function readChoice(): "yes" | "no" | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "yes" || v === "no" ? v : null;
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
 * Small cookie bar. Google Analytics loads only after the visitor presses Accept; the choice is
 * remembered on this device and can be changed from "Cookie settings" (footer, Privacy page).
 */
export function CookieConsent({ gaId, locale }: { gaId: string; locale: "en" | "hi" }) {
  const [open, setOpen] = useState(false);
  const t = TEXT[locale];

  useEffect(() => {
    const choice = readChoice();
    if (choice === "yes") loadAnalytics(gaId);
    if (choice === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen);
  }, [gaId]);

  const choose = (v: "yes" | "no") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
    if (v === "yes") loadAnalytics(gaId);
    else stopAnalytics(gaId);
    setOpen(false);
  };

  if (!open) return null;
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
        <Link href="/privacy#cookies" className="font-semibold text-brand underline-offset-2 hover:underline">
          {t.more}
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose("no")} className="flex-1 rounded-xl border border-line px-4 py-2 text-sm font-semibold transition hover:bg-paper">
          {t.reject}
        </button>
        <button type="button" onClick={() => choose("yes")} className="flex-1 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110">
          {t.accept}
        </button>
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
