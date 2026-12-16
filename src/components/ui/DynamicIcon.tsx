import {
  BadgeCheck, BadgePercent, Briefcase, CalendarHeart, Clapperboard, Coins, Crown, Download, Facebook, FileText, Film,
  FolderOpen, Heart, IdCard, IndianRupee, Instagram, Languages, LayoutDashboard, LayoutTemplate, Mail, MessageCircle,
  Palette, PanelTop, Play, Presentation, RectangleVertical, ScrollText, Settings, Shapes, Smartphone, Sparkles, Store, Sun,
  Upload, Users, Youtube,
} from "lucide-react";
import type { LucideIcon, LucideProps } from "lucide-react";

/**
 * Icons that can be picked by name (format, dashboard tab and category icons). Importing the whole
 * lucide set here used to add ~560 KB of JavaScript to every public page, so only these are bundled.
 * Add a name here when you use a new one; unknown names fall back to Sparkles.
 * The admin panel uses AdminIcon, which still knows every lucide icon.
 */
const ICONS: Record<string, LucideIcon> = {
  BadgeCheck, BadgePercent, Briefcase, CalendarHeart, Clapperboard, Coins, Crown, Download, Facebook, FileText, Film,
  FolderOpen, Heart, IdCard, IndianRupee, Instagram, Languages, LayoutDashboard, LayoutTemplate, Mail, MessageCircle,
  Palette, PanelTop, Play, Presentation, RectangleVertical, ScrollText, Settings, Shapes, Smartphone, Sparkles, Store, Sun,
  Upload, Users, Youtube,
};

export function DynamicIcon({ name, ...props }: { name?: string | null } & LucideProps) {
  const Cmp = (name && ICONS[name]) || Sparkles;
  return <Cmp {...props} />;
}
