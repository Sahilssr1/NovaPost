"use client";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { fontOf, readableOn, type FontStyleKey, type Kit } from "@/lib/brand";
import { nameColor } from "./logo-colors";

/** The font of a text style, for `style={…}`. */
export const kitFont = (kit: Kit, key: FontStyleKey) => {
  const f = fontOf(kit.fonts, key);
  return f ? { fontFamily: `"${f}", "Noto Sans Devanagari", sans-serif` } : undefined;
};

/** A small sample post in the kit's colours, fonts and details. */
export function KitPreview({ kit }: { kit: Kit }) {
  const [main = "#7955E9", accent = "#FF6B4A", third] = kit.colors;
  const on = readableOn(main);
  const button = third ?? accent;
  return (
    <div className="overflow-hidden rounded-3xl shadow-card ring-1 ring-line" style={kitFont(kit, "body")}>
      <div className="relative aspect-square overflow-hidden p-6" style={{ background: main, color: on }}>
        <div className="absolute -right-12 -top-12 size-40 rounded-full" style={{ background: accent }} />
        <p className="relative text-xs font-semibold uppercase tracking-widest opacity-85" style={kitFont(kit, "caption")}>Festive offer</p>
        <p className="relative mt-2 max-w-[75%] text-4xl font-extrabold leading-none" style={kitFont(kit, "title")}>Flat 20% off</p>
        <p className="relative mt-3 text-base font-semibold leading-snug" style={kitFont(kit, "subheading")}>{kit.tagline || "Your tagline appears here"}</p>
        <p className="relative mt-1.5 line-clamp-2 text-sm opacity-90">{kit.assets.lines.find(Boolean) ?? "Visit us today and see what is new."}</p>
        <span className="absolute bottom-6 left-6 rounded-full px-4 py-2 text-sm font-bold" style={{ background: button, color: readableOn(button) }}>Shop now</span>
      </div>
      <div className="flex items-center gap-3 bg-[#fff] p-4 text-[#101828]">
        <div className="grid size-11 shrink-0 grid-rows-1 place-items-center overflow-hidden">
          {kit.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={kit.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="grid size-11 place-items-center rounded-xl text-lg font-bold" style={{ background: main, color: on }}>{(kit.businessName || "B")[0]}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate text-sm font-bold" style={{ color: nameColor(kit.colors), ...kitFont(kit, "heading") }}>{kit.businessName || "Your Business Name"}</p>
          {kit.phone && <p className="flex items-center gap-1 opacity-85"><Phone className="size-3 shrink-0" />{kit.phone}</p>}
          {(kit.website || kit.email) && <p className="flex items-center gap-1 opacity-85">{kit.website ? <Globe className="size-3 shrink-0" /> : <Mail className="size-3 shrink-0" />}<span className="truncate">{kit.website || kit.email}</span></p>}
          {kit.address && <p className="flex items-center gap-1 opacity-85"><MapPin className="size-3 shrink-0" /><span className="truncate">{kit.address}</span></p>}
        </div>
      </div>
    </div>
  );
}
