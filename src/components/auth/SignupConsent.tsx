"use client";
import { useState } from "react";
import Link from "next/link";

const TEXT = {
  en: {
    head: "What we use your details for",
    items: ["Name and email: to make your account, log you in and send account emails.", "Password: saved only as a one-way code.", "Internet address and a random number in your browser: to stop fake accounts and misuse.", "If you join with an invite: the person who invited you sees the first letter of your name, the steps you finish and your plan."],
    after: "You can download your data, correct it, or withdraw your consent by deleting your account at any time in Settings. You can complain to us, and then to the Data Protection Board of India.",
    agree: ["I am 18 or older. I agree to the ", "Terms & Conditions", ", and to Kalavix using my details as described here and in the ", "Privacy Policy", "."],
    other: "हिंदी में पढ़ें",
  },
  hi: {
    head: "आपकी जानकारी किस काम आती है",
    items: ["नाम और ईमेल: अकाउंट बनाने, लॉग-इन कराने और अकाउंट से जुड़े ईमेल भेजने के लिए।", "पासवर्ड: सिर्फ़ एक कोड के रूप में सेव होता है, जिसे वापस पढ़ा नहीं जा सकता।", "इंटरनेट एड्रेस (IP) और ब्राउज़र में रखा एक रैंडम नंबर: नकली अकाउंट और दुरुपयोग रोकने के लिए।", "अगर आप किसी के इनवाइट से जुड़ते हैं: बुलाने वाले को आपके नाम का पहला अक्षर, पूरे किए गए स्टेप और आपका प्लान दिखता है।"],
    after: "आप Settings में कभी भी अपना डेटा डाउनलोड कर सकते हैं, ठीक कर सकते हैं, या अकाउंट डिलीट करके सहमति वापस ले सकते हैं। आप हमसे, और उसके बाद भारत के डेटा संरक्षण बोर्ड से शिकायत कर सकते हैं।",
    agree: ["मेरी उम्र 18 साल या उससे ज़्यादा है। मैं ", "नियम और शर्तें", " मानता/मानती हूँ, और सहमत हूँ कि Kalavix मेरी जानकारी यहाँ और ", "प्राइवेसी पॉलिसी", " में बताए अनुसार इस्तेमाल करे।"],
    other: "Read in English",
  },
};

/** The notice and consent box at sign-up. Never ticked in advance; the notice can be read in English or Hindi. */
export function SignupConsent({ locale, checked, onChange, error }: { locale: "en" | "hi"; checked: boolean; onChange: (v: boolean) => void; error?: string }) {
  const [lang, setLang] = useState(locale);
  const t = TEXT[lang];
  const link = "font-semibold text-brand underline underline-offset-2";
  return (
    <div lang={lang} className={`rounded-2xl border p-4 ${error ? "border-red-500 bg-red-50" : "border-line bg-paper"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-bold">{t.head}</p>
        <button type="button" lang={lang === "en" ? "hi" : "en"} onClick={() => setLang(lang === "en" ? "hi" : "en")} className="shrink-0 text-xs font-semibold text-brand hover:underline">{t.other}</button>
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-muted">{t.items.map((i) => <li key={i}>{i}</li>)}</ul>
      <p className="mt-2 text-xs leading-5 text-muted">{t.after}</p>
      <label htmlFor="consent" className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-6">
        <input id="consent" type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={!!error} aria-describedby={error ? "consent-error" : undefined} className="mt-0.5 size-5 shrink-0 accent-[#7955E9]" />
        <span>{t.agree[0]}<Link href="/terms" target="_blank" className={link}>{t.agree[1]}</Link>{t.agree[2]}<Link href="/privacy" target="_blank" className={link}>{t.agree[3]}</Link>{t.agree[4]}</span>
      </label>
      {error && <p id="consent-error" role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
