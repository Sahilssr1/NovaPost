const tones = {
  brand: "bg-brand-soft text-brand",
  coral: "bg-coral-soft text-[#C2392F]",
  sun: "bg-sun-soft text-[#7A5B00]",
  mint: "bg-mint-soft text-[#0F6B4F]",
  dark: "bg-night text-white",
  neutral: "bg-ink/5 text-muted",
  premium: "bg-gradient-to-r from-[#FFD447] to-[#FF9F43] text-[#3A2400]",
} as const;

export function Badge({ tone = "neutral", children, className = "" }: { tone?: keyof typeof tones; children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${tones[tone]} ${className}`}>{children}</span>;
}
