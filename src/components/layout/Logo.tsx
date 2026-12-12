import Link from "next/link";

/**
 * Kalavix "K" mark, traced from the logo system: a violet K whose lower leg ends
 * in a coral dot. No background tile. `tone="light"` is the dark-surface version.
 */
export function LogoMark({ className = "h-8 w-auto", tone = "color" }: { className?: string; tone?: "color" | "light" | "mono" }) {
  const k = tone === "light" ? "#F8FAFC" : tone === "mono" ? "#101828" : "#7955E9";
  const dot = tone === "mono" ? "#101828" : "#FF6B4A";
  return (
    <svg viewBox="240 165 370 492" className={className} aria-hidden>
      <rect x="245" y="227" width="108" height="349" rx="8" fill={k} />
      <path d="M353 325 L507 172 Q511 168 515 172 L583 240 Q587 244 583 248 L431 402 L588.5 558.5 L511.5 635.5 L353 478 Z" fill={k} />
      <circle cx="550" cy="597" r="55" fill={dot} />
    </svg>
  );
}

/** Mark first, then the "kalavix" wordmark (navy with a violet x; white with a coral x on dark). */
export function Logo({ dark = false, className = "" }: { dark?: boolean; className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 ${className}`} aria-label="Kalavix home">
      <LogoMark className="h-[30px] w-auto" tone={dark ? "light" : "color"} />
      <span className={`font-logo text-[25px] font-bold leading-none tracking-[-0.02em] ${dark ? "text-[#F8FAFC]" : "text-ink"}`}>
        kalavi<span className={dark ? "text-coral" : "text-brand"}>x</span>
      </span>
    </Link>
  );
}
