"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LayoutTemplate, Pencil, Plus, X } from "lucide-react";
import { api } from "@/lib/client";
import { FORMATS } from "@/lib/design/formats";
import { useToast } from "@/components/ui/Toast";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "./parts";

export type DesignCard = { id: string; title: string; format: string; thumbnailUrl: string | null; updatedAt: string; brandTemplate: boolean };

export const designThumb = (d: Pick<DesignCard, "id" | "thumbnailUrl" | "updatedAt">) => d.thumbnailUrl ?? `/api/designs/${d.id}/preview?v=${new Date(d.updatedAt).getTime()}`;
const formatName = (k: string) => FORMATS.find((f) => f.key === k)?.name ?? "Custom size";

function Picture({ d }: { d: DesignCard }) {
  return (
    <div className="grid aspect-[4/3] grid-rows-1 place-items-center overflow-hidden rounded-2xl bg-[#EEEAF8] p-3 ring-1 ring-line dark:bg-brand-soft">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={designThumb(d)} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full rounded-md object-contain shadow-sm" />
    </div>
  );
}

/** Designs the user can start from again and again. Opening one always makes a fresh copy. */
export function BrandTemplates({ designs, setDesigns }: { designs: DesignCard[]; setDesigns: (fn: (d: DesignCard[]) => DesignCard[]) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const router = useRouter();
  const templates = designs.filter((d) => d.brandTemplate);
  const others = designs.filter((d) => !d.brandTemplate);

  const mark = async (d: DesignCard, on: boolean) => {
    setBusy(d.id);
    try {
      await api(`/api/designs/${d.id}`, { method: "PATCH", json: { brandTemplate: on } });
      setDesigns((all) => all.map((x) => (x.id === d.id ? { ...x, brandTemplate: on } : x)));
      if (on) toast.success("Saved as a brand template.");
      else toast.undo("Taken out of brand templates. The design itself is still in My designs.", () => void mark(d, true));
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };
  const use = async (d: DesignCard) => {
    setBusy(d.id);
    try {
      const r = await api<{ design: { id: string } }>(`/api/designs/${d.id}/duplicate?use=1`, { method: "POST" });
      router.push(`/editor/${r.design.id}`);
    } catch (e) {
      toast.error(e);
      setBusy(null);
    }
  };

  return (
    <>
      {templates.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
          {templates.map((d) => (
            <li key={d.id} className="min-w-0">
              <Picture d={d} />
              <p className="mt-2 truncate text-sm font-semibold" title={d.title}>{d.title}</p>
              <p className="truncate text-xs text-muted">{formatName(d.format)}</p>
              <div className="mt-2 flex items-center gap-1">
                <Button size="sm" className="min-w-0 flex-1" loading={busy === d.id} onClick={() => use(d)}>Use</Button>
                <Link href={`/editor/${d.id}`} title="Change the template itself" aria-label={`Edit the template ${d.title}`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"><Pencil className="size-4" /></Link>
                <button type="button" onClick={() => mark(d, false)} title="Take out of brand templates" aria-label={`Take ${d.title} out of brand templates`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"><X className="size-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-start gap-4 rounded-3xl border border-line bg-white p-5 sm:p-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><LayoutTemplate className="size-5" /></span>
          <div>
            <p className="font-display text-lg font-bold">Make a design once, use it every time</p>
            <p className="mt-1 text-sm text-muted">Pick one of your designs below, like your daily offer or price list. Next time you press <b>Use</b>, a fresh copy opens and the original stays safe.</p>
          </div>
        </div>
      )}
      <Card title="Turn one of your designs into a brand template" right={others.length ? undefined : <ButtonLink href="/templates" size="sm" variant="outline">Browse templates</ButtonLink>}>
        {others.length ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            {others.slice(0, 12).map((d) => (
              <li key={d.id} className="min-w-0">
                <Picture d={d} />
                <p className="mt-2 truncate text-sm font-semibold" title={d.title}>{d.title}</p>
                <Button size="sm" variant="outline" className="mt-2 w-full" loading={busy === d.id} onClick={() => mark(d, true)}><Plus className="size-4" /> Add</Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{templates.length ? "All your recent designs are brand templates already." : "You have no designs yet. Make one from a template first."}</p>
        )}
      </Card>
    </>
  );
}
