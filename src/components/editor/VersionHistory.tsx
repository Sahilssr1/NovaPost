"use client";
import { useEffect, useMemo, useState } from "react";
import { History, Loader2, RotateCcw } from "lucide-react";
import { FONT_FAMILIES, googleFontsHref } from "@/lib/design/fonts";
import { designToSvg } from "@/lib/design/svg";
import type { DesignDoc } from "@/lib/design/types";
import { api, cn } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

type V = { id: string; createdAt: string };
type Full = { data: DesignDoc; icons: Record<string, string> };

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
function day(iso: string) {
  const d = new Date(iso);
  const start = new Date().setHours(0, 0, 0, 0);
  if (d.getTime() >= start) return "Today";
  if (d.getTime() >= start - 86_400_000) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

/**
 * The version as a small web page: SVG pages plus their fonts. It is shown in a sandboxed frame without scripts,
 * because a design can contain text and colours that came from someone else's shared copy.
 */
function previewHtml({ data, icons }: Full) {
  const extra = [...new Set(data.pages.flatMap((p) => p.elements.flatMap((e) => (e.type === "text" ? [e.fontFamily] : []))))].filter((f) => !FONT_FAMILIES.includes(f));
  const links = [googleFontsHref(), ...extra.map((f) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, "+")}&display=swap`)];
  const pages = data.pages.map((_, i) => designToSvg(data, { page: i, icons })).join("");
  return `<!doctype html>${links.map((l) => `<link rel="stylesheet" href="${l.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">`).join("")}<style>body{margin:0;background:#eceaf3}body>svg{display:block;width:100%;height:auto;background:#fff}body>svg+svg{margin-top:10px}</style>${pages}`;
}

/** Lists the saved versions of a design; the user can look at one and bring it back. */
export function VersionHistory({ open, onClose, designId, onRestore }: { open: boolean; onClose: () => void; designId: string; onRestore: (versionId: string) => Promise<boolean> }) {
  const toast = useToast();
  const [list, setList] = useState<V[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [full, setFull] = useState<Full | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setList(null);
    setPicked(null);
    api<{ versions: V[] }>(`/api/designs/${designId}/versions`)
      .then((r) => {
        if (!alive) return;
        setList(r.versions);
        setPicked(r.versions[0]?.id ?? null);
      })
      .catch((e) => {
        if (!alive) return;
        setList([]);
        toast.error(e);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, designId]);

  useEffect(() => {
    setFull(null);
    if (!picked) return;
    let alive = true;
    api<Full>(`/api/designs/${designId}/versions/${picked}`)
      .then((r) => alive && setFull(r))
      .catch((e) => alive && toast.error(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, designId]);

  const html = useMemo(() => (full ? previewHtml(full) : ""), [full]);
  const days = useMemo(() => {
    const out: { name: string; items: V[] }[] = [];
    for (const v of list ?? []) {
      const name = day(v.createdAt);
      if (out.at(-1)?.name === name) out.at(-1)!.items.push(v);
      else out.push({ name, items: [v] });
    }
    return out;
  }, [list]);

  const restore = async () => {
    if (!picked) return;
    setBusy(true);
    const ok = await onRestore(picked);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Version history" width="max-w-3xl">
      {!list ? (
        <Loader2 className="mx-auto my-12 size-6 animate-spin text-muted" />
      ) : !list.length ? (
        <div className="py-8 text-center">
          <History className="mx-auto size-8 text-muted" />
          <p className="mt-3 font-semibold">No earlier versions yet</p>
          <p className="mt-1 text-sm text-muted">Keep editing. Earlier versions are saved by themselves every few minutes.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="max-h-36 shrink-0 space-y-3 overflow-y-auto scrollbar-thin sm:max-h-[56vh] sm:w-44">
            {days.map((g) => (
              <div key={g.name}>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.name}</p>
                <div className="grid grid-cols-3 gap-1 sm:grid-cols-1">
                  {g.items.map((v) => (
                    <button key={v.id} type="button" aria-pressed={picked === v.id} onClick={() => setPicked(v.id)} className={cn("min-h-10 rounded-xl px-3 text-left text-sm font-medium", picked === v.id ? "bg-brand/10 text-brand ring-1 ring-brand/40" : "hover:bg-ink/5")}>
                      {time(v.createdAt)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="h-[42vh] rounded-2xl bg-[#eceaf3] p-3 sm:h-[48vh]">
              <div className="grid h-full place-items-center" style={{ containerType: "size" }}>
              {full ? (
                <iframe
                  title="Preview of this version"
                  sandbox="allow-same-origin" // no allow-scripts: nothing in it can run
                  srcDoc={html}
                  style={{ width: `min(100cqw, ${(100 * full.data.width) / full.data.height}cqh)`, aspectRatio: `${full.data.width} / ${full.data.height}` }}
                  className="rounded-md border-0 bg-white"
                />
              ) : (
                <Loader2 className="size-6 animate-spin text-muted" />
              )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 basis-full text-xs text-muted sm:flex-1 sm:basis-0">Your current design is kept as a version too, so you can switch back.</p>
              <Button onClick={restore} loading={busy} disabled={!full}><RotateCcw className="size-4" /> Restore this version</Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
