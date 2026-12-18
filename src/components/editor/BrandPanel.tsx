"use client";
import Link from "next/link";
import { useState } from "react";
import { Wand2, Plus, Settings2 } from "lucide-react";
import type { BrandRole } from "@/lib/design/types";
import { useToast } from "@/components/ui/Toast";
import { useSetBackground } from "./background";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";
import { applyBrand, brandTextEl, brandValue, imageEl } from "./ops";

const DETAILS: { role: BrandRole; label: string }[] = [
  { role: "brand.name", label: "Business name" },
  { role: "brand.tagline", label: "Tagline" },
  { role: "brand.phone", label: "Phone" },
  { role: "brand.whatsapp", label: "WhatsApp" },
  { role: "brand.website", label: "Website" },
  { role: "brand.email", label: "Email" },
  { role: "brand.address", label: "Address" },
  { role: "brand.social", label: "Social handle" },
];

export function BrandPanel() {
  const { kits, activeKit, setActiveKit } = useEditorCtx();
  const toast = useToast();
  const [fonts, setFonts] = useState(false);
  const selected = useEditor((s) => s.selected);
  const setBackground = useSetBackground();

  if (!kits.length || !activeKit) {
    return (
      <div className="space-y-3 py-4 text-center text-sm text-muted">
        <p>Add your business details once and fill every design in one click.</p>
        <Link href="/dashboard/brand" target="_blank" className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white">
          <Plus className="size-4" /> Create brand kit
        </Link>
      </div>
    );
  }

  const apply = () => {
    const st = useEditor.getState();
    const r = applyBrand(st.doc, activeKit, { fonts });
    if (!r.changed) {
      toast.info(r.missing.length ? `Fill in ${r.missing.map((m) => m.replace("brand.", "")).join(", ")} in your brand kit first.` : "No business-detail slots in this design. Add details below.");
      return;
    }
    st.commitDoc(() => r.doc);
    toast.success(`Updated ${r.changed} element${r.changed === 1 ? "" : "s"}${r.missing.length ? ` · missing: ${r.missing.map((m) => m.replace("brand.", "")).join(", ")}` : ""}`);
  };

  const insert = (role: BrandRole) => {
    const st = useEditor.getState();
    const v = brandValue(activeKit, role);
    if (!v) return;
    st.addElements([brandTextEl(st.doc, role, v)]);
  };

  const insertLogo = () => {
    const st = useEditor.getState();
    if (!activeKit.logoUrl) return;
    const s = Math.min(st.doc.width, st.doc.height) * 0.2;
    st.addElements([imageEl(st.doc, activeKit.logoUrl, { width: 1, height: 1 }, { role: "brand.logo", name: "Logo", width: s, height: s, x: (st.doc.width - s) / 2, y: (st.doc.height - s) / 2 })]);
  };

  const colorSelected = (c: string) => {
    const st = useEditor.getState();
    if (!selected.length) return setBackground({ type: "solid", color: c });
    st.updateElements(selected, (el) => (el.type === "text" || el.type === "shape" ? { fill: { type: "solid", color: c } } : el.type === "icon" ? { color: c } : {}));
  };

  return (
    <div className="space-y-4">
      {kits.length > 1 && (
        <select aria-label="Brand kit" value={activeKit.id} onChange={(e) => setActiveKit(e.target.value)} className="w-full rounded-lg border border-line bg-white px-2.5 py-2 text-sm">
          {kits.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      )}
      <div className="rounded-2xl bg-gradient-to-br from-brand to-[#4A2FC0] p-4 text-white">
        <div className="flex items-center gap-3">
          {activeKit.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={activeKit.logoUrl} alt="" className="size-11 rounded-xl bg-white object-contain p-1" />
          ) : (
            <div className="grid size-11 place-items-center rounded-xl bg-white/15 text-lg font-bold">{(activeKit.businessName ?? activeKit.name)[0]}</div>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{activeKit.businessName || "Business name not set"}</p>
            <p className="truncate text-xs text-white/70">{activeKit.phone || activeKit.website || "Add contact details"}</p>
          </div>
        </div>
        <button type="button" onClick={apply} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-sun py-2.5 text-sm font-bold text-ink hover:brightness-105">
          <Wand2 className="size-4" /> Apply business details
        </button>
        <label className="mt-2 flex items-center gap-2 text-xs text-white/80">
          <input type="checkbox" checked={fonts} onChange={(e) => setFonts(e.target.checked)} className="accent-[#FFD447]" /> Also use my brand fonts
        </label>
      </div>

      {activeKit.colors.length > 0 && (
        <div>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Brand colours</h3>
          <div className="flex flex-wrap gap-2">
            {activeKit.colors.map((c) => (
              <button key={c} type="button" title={selected.length ? "Colour the selection" : "Use as background"} onClick={() => colorSelected(c)} className="size-9 rounded-xl ring-1 ring-black/10 transition hover:scale-105" style={{ background: c }} aria-label={`Brand colour ${c}`} />
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-muted">{selected.length ? "Click to recolour the selection." : "Click to set the page background."}</p>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Add to design</h3>
        <div className="space-y-1.5">
          {activeKit.logoUrl && (
            <button type="button" onClick={insertLogo} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm ring-1 ring-line hover:ring-brand">
              Logo <Plus className="size-4 text-muted" />
            </button>
          )}
          {DETAILS.map((d) => {
            const v = brandValue(activeKit, d.role);
            return (
              <button key={d.role} type="button" disabled={!v} onClick={() => insert(d.role)} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ring-1 ring-line hover:ring-brand disabled:opacity-40">
                <span className="min-w-0">
                  <span className="block text-[11px] text-muted">{d.label}</span>
                  <span className="block truncate">{v || "Not set"}</span>
                </span>
                <Plus className="size-4 shrink-0 text-muted" />
              </button>
            );
          })}
        </div>
      </div>
      <Link href="/dashboard/brand" target="_blank" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-brand">
        <Settings2 className="size-3.5" /> Edit brand kit
      </Link>
    </div>
  );
}
