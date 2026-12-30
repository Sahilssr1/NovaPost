"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Copy, MoreVertical, Pencil, Plus, Search, Trash2, ExternalLink, FolderOpen } from "lucide-react";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/EmptyState";
import { FORMATS } from "@/lib/design/formats";

type D = { id: string; title: string; format: string; width: number; height: number; thumbnailUrl: string | null; updatedAt: string; brandTemplate: boolean };

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function DesignsGrid({ initial }: { initial: D[] }) {
  const [items, setItems] = useState(initial);
  const [q, setQ] = useState("");
  const [format, setFormat] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<D | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  // server data wins whenever the page is refreshed (e.g. after duplicate/delete)
  useEffect(() => setItems(initial), [initial]);

  const formats = useMemo(() => [...new Set(items.map((d) => d.format))], [items]);
  const shown = items.filter((d) => (!q || d.title.toLowerCase().includes(q.toLowerCase())) && (!format || d.format === format));
  const fmtName = (k: string) => FORMATS.find((f) => f.key === k)?.name ?? k;

  const duplicate = async (d: D) => {
    setMenu(null);
    try {
      const r = await api<{ design: { id: string } }>(`/api/designs/${d.id}/duplicate`, { method: "POST" });
      toast.success("Design duplicated");
      router.refresh();
      setItems((x) => (x.some((y) => y.id === r.design.id) ? x : [{ ...d, id: r.design.id, title: `${d.title} (copy)`, brandTemplate: false, updatedAt: new Date().toISOString() }, ...x]));
    } catch (e) {
      toast.error(e);
    }
  };
  const rename = async (title: string) => {
    if (!renaming) return;
    setBusy(true);
    try {
      await api(`/api/designs/${renaming.id}`, { method: "PATCH", json: { title } });
      setItems((x) => x.map((d) => (d.id === renaming.id ? { ...d, title } : d)));
      setRenaming(null);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const markTemplate = async (d: D) => {
    setMenu(null);
    const on = !d.brandTemplate;
    try {
      await api(`/api/designs/${d.id}`, { method: "PATCH", json: { brandTemplate: on } });
      setItems((x) => x.map((y) => (y.id === d.id ? { ...y, brandTemplate: on } : y)));
      toast.success(on ? "Saved as a brand template. Find it under Brand kit and in the editor's Brand tab." : "Taken out of brand templates.");
    } catch (e) {
      toast.error(e);
    }
  };
  /** Moves the design to the Trash. No "are you sure?" needed: Undo, or Restore from the Trash, brings it back. */
  const remove = async (d: D) => {
    setMenu(null);
    try {
      await api(`/api/designs/${d.id}`, { method: "DELETE" });
      setItems((x) => x.filter((y) => y.id !== d.id));
      toast.undo("Moved to Trash", async () => {
        try {
          await api(`/api/designs/${d.id}/restore`, { method: "POST" });
          router.refresh();
        } catch (e) {
          toast.error(e);
        }
      });
      router.refresh();
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3 sm:flex-nowrap">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your designs" className="pl-10" aria-label="Search your designs" />
        </div>
        {formats.length > 1 && (
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 scrollbar-none max-sm:order-last max-sm:w-[calc(100%+2rem)] sm:mx-0 sm:px-0">
            <Chip on={!format} onClick={() => setFormat("")}>All</Chip>
            {formats.map((f) => <Chip key={f} on={format === f} onClick={() => setFormat(f)}>{fmtName(f)}</Chip>)}
          </div>
        )}
        <Link href="/dashboard/trash" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-sm font-semibold text-ink/75 hover:border-ink/30"><Trash2 className="size-4" /> Trash</Link>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<FolderOpen />} title="No designs yet" body="Pick a template or start from a blank size. Everything you make is saved here.">
          <ButtonLink href="/create"><Plus className="size-4" /> Create a design</ButtonLink>
          <ButtonLink href="/templates" variant="outline">Browse templates</ButtonLink>
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          <li>
            <Link href="/create" className="grid aspect-[4/3] place-items-center rounded-2xl border-2 border-dashed border-brand/30 bg-brand-soft/50 text-brand transition hover:border-brand hover:bg-brand-soft">
              <span className="flex flex-col items-center gap-2 text-sm font-semibold"><span className="grid size-11 place-items-center rounded-full bg-brand text-white"><Plus className="size-5" /></span>New design</span>
            </Link>
          </li>
          {shown.map((d) => (
            <li key={d.id} className="group relative min-w-0">
              <Link href={`/editor/${d.id}`} prefetch={false} className="block">
                <div className="grid aspect-[4/3] grid-rows-1 place-items-center overflow-hidden rounded-2xl bg-[#EEEAF8] p-3 ring-1 ring-line transition group-hover:ring-2 group-hover:ring-brand">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img decoding="async" src={d.thumbnailUrl ?? `/api/designs/${d.id}/preview?v=${new Date(d.updatedAt).getTime()}`} alt="" loading="lazy" className="max-h-full max-w-full rounded-md object-contain shadow-sm" />
                </div>
                {d.brandTemplate && <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white"><BadgeCheck className="size-3" /> Brand template</span>}
              </Link>
              <div className="mt-2 flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <Link href={`/editor/${d.id}`} prefetch={false} className="block truncate text-sm font-semibold hover:text-brand">{d.title}</Link>
                  <p className="truncate text-xs text-muted">{fmtName(d.format)} · {ago(d.updatedAt)}</p>
                </div>
                <button type="button" aria-label={`Actions for ${d.title}`} aria-expanded={menu === d.id} onClick={() => setMenu(menu === d.id ? null : d.id)} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink">
                  <MoreVertical className="size-4" />
                </button>
              </div>
              {menu === d.id && (
                <>
                  <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenu(null)} />
                  <div className="absolute right-0 top-full z-40 mt-1 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-xl" role="menu">
                    <MenuItem icon={ExternalLink} onClick={() => router.push(`/editor/${d.id}`)}>Open</MenuItem>
                    <MenuItem icon={Pencil} onClick={() => { setMenu(null); setRenaming(d); }}>Rename</MenuItem>
                    <MenuItem icon={Copy} onClick={() => duplicate(d)}>Duplicate</MenuItem>
                    <MenuItem icon={BadgeCheck} onClick={() => markTemplate(d)}>{d.brandTemplate ? "Remove brand template" : "Save as brand template"}</MenuItem>
                    <MenuItem icon={Trash2} danger onClick={() => remove(d)}>Move to Trash</MenuItem>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && shown.length === 0 && <p className="py-10 text-center text-muted">No designs match “{q}”.</p>}

      <Modal open={!!renaming} onClose={() => setRenaming(null)} title="Rename design">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = String(new FormData(e.currentTarget).get("title") ?? "").trim();
            if (v) rename(v);
          }}
          className="space-y-4"
        >
          <Input name="title" defaultValue={renaming?.title} maxLength={120} autoFocus aria-label="Design name" key={renaming?.id} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRenaming(null)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition", on ? "bg-ink text-white" : "border border-line bg-white text-ink/75 hover:border-ink/30")}>
      {children}
    </button>
  );
}

function MenuItem({ icon: Icon, onClick, danger, children }: { icon: React.ComponentType<{ className?: string }>; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium", danger ? "text-red-600 hover:bg-red-50" : "hover:bg-paper")}>
      <Icon className="size-4" /> {children}
    </button>
  );
}
