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
  if (name === "Facebook") return <FacebookLogo {...props} />;
  const Cmp = (name && ICONS[name]) || Sparkles;
  return <Cmp {...props} />;
}
