"use client";
import { useState } from "react";
import Link from "next/link";
import { Cookie, Download, FileCheck2, Send, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Select, Textarea } from "@/components/ui/Field";
import { CookieSettingsLink } from "@/components/CookieConsent";
import { PRIVACY_REQUESTS, PRIVACY_REQUEST_KEYS, REPLY_DAYS, type PrivacyRequest } from "@/lib/privacy";
import { dbText } from "@/lib/i18n-account";

const TEXT = {
  en: {
    title: "Your privacy", sub: "Your rights over your data under India's data protection law (DPDP Act, 2023).",
    export: "Download my data", exportSub: "Your profile, designs, brand kits, payments and activity in one file.", exportBtn: "Download",
    cookies: "Cookie choices", cookiesSub: "Allow or stop visit statistics.", cookiesBtn: "Change",
    consent: "Your consent", given: (d: string) => `Given on ${d}, when you signed up.`, joined: (d: string) => `Your account was made on ${d}.`, withdraw: "To withdraw it, delete your account below. For one part of it, send us a request.",
    ask: "Send a request", askSub: `We answer within ${REPLY_DAYS} days.`, type: "What do you need?", message: "Details", hint: "For a nominee, give the person's name, email and phone number. Don't send passwords or card numbers.", send: "Send request",
    sent: (ref: string) => `We got your request. Its number is ${ref}. We also emailed it to you.`,
    links: [["Privacy Policy", "/privacy"], ["Terms & Conditions", "/terms"], ["Cookie Policy", "/cookie-policy"], ["Disclaimer", "/disclaimer"], ["Refunds", "/refund-policy"]],
  },
  hi: {
    title: "आपकी प्राइवेसी", sub: "भारत के डेटा संरक्षण क़ानून (DPDP Act, 2023) के तहत अपने डेटा पर आपके अधिकार।",
    export: "मेरा डेटा डाउनलोड करें", exportSub: "आपकी प्रोफ़ाइल, डिज़ाइन, ब्रांड किट, पेमेंट और गतिविधि एक फ़ाइल में।", exportBtn: "डाउनलोड",
    cookies: "कुकी की पसंद", cookiesSub: "विज़िट के आँकड़ों को अनुमति दें या रोकें।", cookiesBtn: "बदलें",
    consent: "आपकी सहमति", given: (d: string) => `${d} को साइन-अप के समय दी गई।`, joined: (d: string) => `आपका अकाउंट ${d} को बना था।`, withdraw: "इसे वापस लेने के लिए नीचे अपना अकाउंट डिलीट करें। सिर्फ़ किसी एक हिस्से के लिए हमें अनुरोध भेजें।",
    ask: "अनुरोध भेजें", askSub: `हम ${REPLY_DAYS} दिन के अंदर जवाब देते हैं।`, type: "आपको क्या चाहिए?", message: "जानकारी", hint: "नामित व्यक्ति के लिए उनका नाम, ईमेल और फ़ोन नंबर लिखें। पासवर्ड या कार्ड नंबर न भेजें।", send: "अनुरोध भेजें",
    sent: (ref: string) => `आपका अनुरोध मिल गया। इसका नंबर ${ref} है। हमने इसे ईमेल भी किया है।`,
    links: [["प्राइवेसी पॉलिसी", "/privacy"], ["नियम और शर्तें", "/terms"], ["कुकी पॉलिसी", "/cookie-policy"], ["डिस्क्लेमर", "/disclaimer"], ["रिफ़ंड", "/refund-policy"]],
  },
};

/** Settings → Your privacy: download my data, cookie choice, consent record, and requests with a number. */
export function PrivacyCenter({ locale, consentOn, since, cookies }: { locale: "en" | "hi"; consentOn: string | null; since: string; cookies: boolean }) {
  const t = TEXT[locale];
  const [type, setType] = useState<PrivacyRequest>("access");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const r = await api<{ ref: string }>("/api/account/privacy-request", { method: "POST", json: { type, message } });
      setDone(r.ref);
      setMessage("");
    } catch (err) {
      const issue = ((err as ApiError).data as { issues?: { fieldErrors?: Record<string, string[]> } } | undefined)?.issues?.fieldErrors?.message?.[0];
      setError(dbText(issue ?? (err as Error).message, locale));
    }
    setBusy(false);
  };

  const row = "flex flex-wrap items-center gap-x-4 gap-y-3 py-4";
  const icon = "grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand";
  const button = "inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-brand hover:text-brand";
  return (
    <section id="privacy" className="mt-6 scroll-mt-24 rounded-3xl border border-line bg-white p-5 sm:p-6" aria-labelledby="privacy-title">
      <div className="flex items-start gap-3">
        <span className={icon}><ShieldCheck className="size-5" /></span>
        <div>
          <h2 id="privacy-title" className="font-display text-lg font-bold">{t.title}</h2>
          <p className="mt-0.5 text-sm text-muted">{t.sub}</p>
        </div>
      </div>

      <div className="mt-3 divide-y divide-line">
        <div className={row}>
          <span className={icon}><Download className="size-5" /></span>
          <div className="min-w-0 flex-1 basis-48"><p className="font-semibold">{t.export}</p><p className="text-sm text-muted">{t.exportSub}</p></div>
          <a href="/api/account/export" download className={button}>{t.exportBtn}</a>
        </div>
        {cookies && (
          <div className={row}>
            <span className={icon}><Cookie className="size-5" /></span>
            <div className="min-w-0 flex-1 basis-48"><p className="font-semibold">{t.cookies}</p><p className="text-sm text-muted">{t.cookiesSub}</p></div>
            <CookieSettingsLink className={button}>{t.cookiesBtn}</CookieSettingsLink>
          </div>
        )}
        <div className={row}>
          <span className={icon}><FileCheck2 className="size-5" /></span>
          <div className="min-w-0 flex-1 basis-48"><p className="font-semibold">{t.consent}</p><p className="text-sm text-muted">{consentOn ? t.given(consentOn) : t.joined(since)} {t.withdraw}</p></div>
        </div>
        <form onSubmit={send} className="py-4" noValidate>
          <div className="flex items-center gap-4">
            <span className={icon}><Send className="size-5" /></span>
            <div><p className="font-semibold">{t.ask}</p><p className="text-sm text-muted">{t.askSub}</p></div>
          </div>
          <div className="mt-4 grid gap-4 sm:pl-14">
            <label className="block text-sm font-semibold"><span className="block">{t.type}</span>
              <Select value={type} onChange={(e) => setType(e.target.value as PrivacyRequest)} className="mt-1.5 max-w-md font-normal">
                {PRIVACY_REQUEST_KEYS.map((k) => <option key={k} value={k}>{PRIVACY_REQUESTS[k][locale]}</option>)}
              </Select>
            </label>
            <label className="block text-sm font-semibold"><span className="block">{t.message}</span>
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={3000} aria-describedby="privacy-hint" className="mt-1.5 font-normal" />
              <span id="privacy-hint" className="mt-1 block text-xs font-normal text-muted">{t.hint}</span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
            {done && <p role="status" className="rounded-xl bg-[#E3F7EC] px-4 py-3 text-sm font-medium text-[#0F7B5C]">{t.sent(done)}</p>}
            <div><Button type="submit" loading={busy} disabled={!message.trim()}>{t.send}</Button></div>
          </div>
        </form>
      </div>
      <p className="flex flex-wrap gap-x-5 border-t border-line pt-3 text-sm">
        {t.links.map(([label, href]) => <Link key={href} href={href} className="inline-flex min-h-9 items-center font-semibold text-muted hover:text-brand">{label}</Link>)}
      </p>
    </section>
  );
}
