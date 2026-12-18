import {
  BadgeCheck, BadgePercent, Briefcase, CalendarHeart, Clapperboard, Coins, Crown, Download, FileText, Film,
  FolderOpen, Heart, IdCard, IndianRupee, Instagram, Languages, LayoutDashboard, LayoutTemplate, Mail, MessageCircle,
  Palette, PanelTop, Play, Presentation, RectangleVertical, ScrollText, Settings, Shapes, Smartphone, Sparkles, Store, Sun,
  Upload, Users, Youtube,
} from "lucide-react";
import type { LucideIcon, LucideProps } from "lucide-react";
import { useId } from "react";

/** The round blue Facebook logo (vector), with a thin white edge so it reads on coloured tiles. */
function FacebookLogo({ className, style }: LucideProps) {
  const clip = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <circle cx="12" cy="12" r="11" />
        </clipPath>
      </defs>
      <circle cx="12" cy="12" r="12" fill="#fff" />
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        clipPath={`url(#${clip})`}
        fill="#fff"
        d="M10.25 25V15.45H7.3V12.1h2.95V9.55c0-2.95 1.75-4.6 4.45-4.6 1.15 0 2.1.1 2.65.17v2.85h-1.55c-1.35 0-1.75.8-1.75 1.75v2.38h3.2l-.5 3.35h-2.7V25z"
      />
    </svg>
  );
}

/** Instagram's camera logo on its colour gradient, with a thin white edge. */
function InstagramLogo({ className, style }: LucideProps) {
  const g = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={g} cx="0.3" cy="1.07" r="1.15">
          <stop offset="0" stopColor="#FFD776" />
          <stop offset="0.12" stopColor="#FDC352" />
          <stop offset="0.45" stopColor="#F2335F" />
          <stop offset="0.75" stopColor="#C32AA3" />
          <stop offset="1" stopColor="#6A3FD9" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="24" height="24" rx="6.6" fill="#fff" />
      <rect x="1" y="1" width="22" height="22" rx="6" fill={`url(#${g})`} />
      <rect x="5.4" y="5.4" width="13.2" height="13.2" rx="4" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="16.1" cy="7.9" r="1" fill="#fff" />
    </svg>
  );
}

/** WhatsApp's green chat bubble with the phone, with a thin white edge. */
function WhatsAppLogo({ className, style }: LucideProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
      <path fill="#fff" d="M12 0a12 12 0 0 0-10.4 18L0 24l6.2-1.6A12 12 0 1 0 12 0z" />
      <path fill="#25D366" d="M12 1.1A10.9 10.9 0 0 0 2.8 17.8l-1.3 4.7 4.9-1.3A10.9 10.9 0 1 0 12 1.1z" />
      <path fill="none" stroke="#fff" strokeWidth="1.5" d="M12 3.6a8.4 8.4 0 0 0-7.2 12.8l-.8 3.1 3.2-.8A8.4 8.4 0 1 0 12 3.6z" />
      <path
        fill="#fff"
        d="M9.2 7.4c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.2.7.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.5-1.4-1.8-.1-.3 0-.4.1-.5l.4-.5.3-.4c.1-.2 0-.3 0-.5l-.9-1.9z"
      />
    </svg>
  );
}

/** YouTube's red play button, with a thin white edge. */
function YouTubeLogo({ className, style }: LucideProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true">
      <rect x="0" y="3.6" width="24" height="16.8" rx="5.2" fill="#fff" />
      <rect x="1" y="4.6" width="22" height="14.8" rx="4.4" fill="#FF0000" />
      <path fill="#fff" d="M9.7 8.6v6.8l5.9-3.4z" />
    </svg>
  );
}

/** Real brand logos for the social formats (drawn here, no outside files). */
const BRAND: Record<string, (p: LucideProps) => React.ReactElement> = {
  Facebook: FacebookLogo,
  Instagram: InstagramLogo,
  WhatsApp: WhatsAppLogo,
  YouTube: YouTubeLogo,
};
export const isBrandIcon = (name?: string | null) => !!name && name in BRAND;

/**
 * Icons that can be picked by name (format, dashboard tab and category icons). Importing the whole
 * lucide set here used to add ~560 KB of JavaScript to every public page, so only these are bundled.
 * Add a name here when you use a new one; unknown names fall back to Sparkles.
 * The admin panel uses AdminIcon, which still knows every lucide icon.
 */
const ICONS: Record<string, LucideIcon> = {
  BadgeCheck, BadgePercent, Briefcase, CalendarHeart, Clapperboard, Coins, Crown, Download, FileText, Film,
  FolderOpen, Heart, IdCard, IndianRupee, Instagram, Languages, LayoutDashboard, LayoutTemplate, Mail, MessageCircle,
  Palette, PanelTop, Play, Presentation, RectangleVertical, ScrollText, Settings, Shapes, Smartphone, Sparkles, Store, Sun,
  Upload, Users, Youtube,
};

export function DynamicIcon({ name, ...props }: { name?: string | null } & LucideProps) {
  const Brand = name ? BRAND[name] : undefined;
  if (Brand) return <Brand className={props.className} style={props.style} />;
  const Cmp = (name && ICONS[name]) || Sparkles;
  return <Cmp {...props} />;
}
