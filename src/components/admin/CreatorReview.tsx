"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select, Textarea } from "@/components/ui/Field";
import { Pager, SearchBox, usePaged } from "@/components/ui/Paged";
import { Panel, dateTimeIN } from "@/components/admin/ui";
import { TIERS, TIER_INFO, type Tier } from "@/lib/tiers";
import { drawThumbnail, saveThumbnail } from "@/lib/design/import/thumbnail";

type Opt = { id: string; name: string };
type Item = {
  id: string; title: string; description: string | null; format: string; kind: string; width: number; height: number; submittedAt: string | null; updatedAt: string; languageCode: string;
  categoryId: string | null; festivalId: string | null; industryId: string | null; tags: string[];
  createdBy: { id: string; email: string; creatorProfile: { displayName: string; status: string } | null } | null;
};

export function CreatorReview({ options }: { options: { categories: Opt[]; festivals: Opt[]; industries: Opt[] } }) {
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: Item[] }>("/api/admin/creators/review")).items);
    } catch (e) {
      toast.error(e);
      setItems([]);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [load]);

  const list = usePaged(items ?? [], (t) => `${t.title} ${t.tags.join(" ")} ${t.createdBy?.email ?? ""} ${t.createdBy?.creatorProfile?.displayName ?? ""}`, 10);

  if (items === null) return <div className="skeleton h-64 rounded-2xl" />;
  if (items.length === 0) return <Panel><p className="py-8 text-center text-sm text-muted">Nothing waiting for review.</p></Panel>;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={list.q} onChange={list.setQ} label="Search title, tag or creator" />
        <p className="text-sm text-muted">{items.length} waiting, oldest first.</p>
      </div>
      {list.total === 0 && <Panel><p className="py-6 text-center text-sm text-muted">Nothing found. Try another word.</p></Panel>}
      {list.shown.map((t) => <ReviewCard key={t.id} t={t} options={options} onDone={() => setItems((xs) => xs?.filter((x) => x.id !== t.id) ?? null)} />)}
      <Pager {...list.pager} />
    </div>
  );
}

function ReviewCard({ t, options, onDone }: { t: Item; options: { categories: Opt[]; festivals: Opt[]; industries: Opt[] }; onDone: () => void }) {
  const toast = useToast();
  const [tier, setTier] = useState<Tier>("ESSENTIALS");
  const [cat, setCat] = useState(t.categoryId ?? "");
  const [fest, setFest] = useState(t.festivalId ?? "");
  const [ind, setInd] = useState(t.industryId ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const creator = t.createdBy?.creatorProfile;
  // the real picture with photos and fonts, drawn here once the card comes into view; it becomes the thumbnail when published
  const [shot, setShot] = useState<string | null>(null);
  const [shotError, setShotError] = useState("");
  const [big, setBig] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const draw = useCallback(() => {
    setShotError("");
    drawThumbnail(t.id).then(setShot, (e: Error) => setShotError(e.message));
  }, [t.id]);
  useEffect(() => {
    const seen = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      draw();
    }, { rootMargin: "300px" });
    if (card.current) seen.observe(card.current);
    return () => seen.disconnect();
  }, [draw]);

  const act = async (action: "approve" | "reject") => {
    if (action === "reject" && !note.trim()) return toast.info("Write what the creator should change.");
    setBusy(action);
    try {
      if (action === "approve" && shot) await saveThumbnail(t.id, shot);
      await api("/api/admin/creators/review", { method: "POST", json: { templateId: t.id, action, tier, categoryId: cat || null, festivalId: fest || null, industryId: ind || null, note: note.trim() || undefined } });
      toast.success(action === "approve" ? `“${t.title}” is live` : "Sent back to the creator");
      onDone();
    } catch (e) {
      toast.error(e);
      setBusy(null);
    }
  };

  return (
    <Panel>
      <div className="grid gap-5 md:grid-cols-[minmax(0,320px)_1fr]">
        <div ref={card} className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-paper ring-1 ring-line">
          {shot ? (
            <button type="button" onClick={() => setBig(true)} className="grid size-full cursor-zoom-in place-items-center" aria-label={`Open a large preview of ${t.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shot} alt={t.title} className="max-h-full max-w-full object-contain" />
            </button>
          ) : shotError ? (
            <div className="p-5 text-center text-sm">
              <p className="font-semibold text-[#C2392F]">The design can&apos;t be shown, so it can&apos;t be published.</p>
              <p className="mt-1 text-muted">{shotError}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={draw}>Try again</Button>
            </div>
          ) : (
            <div className="skeleton size-full" />
          )}
        </div>
        {shot && (
          <Modal open={big} onClose={() => setBig(false)} title={t.title} width="max-w-3xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot} alt={t.title} className="mx-auto max-h-[80dvh] max-w-full object-contain p-4" />
          </Modal>
        )}
        <div className="min-w-0 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">{t.title}</h2>
            <p className="text-sm text-muted">
              by <b className="text-ink">{creator?.displayName ?? "Unknown"}</b> ({t.createdBy?.email}) · {t.width} × {t.height} · {t.kind === "VIDEO" ? "Video" : "Image"} · sent {dateTimeIN(t.submittedAt)}
            </p>
            {creator && creator.status !== "APPROVED" && <p className="mt-1 text-sm font-semibold text-[#C2392F]">This creator is {creator.status.toLowerCase()}, so it can't be published.</p>}
            {t.description && <p className="mt-2 text-sm">{t.description}</p>}
            {t.tags.length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{t.tags.map((x) => <span key={x} className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-muted">{x}</span>)}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-muted">Tier (sets price and creator earnings)
              <Select value={tier} onChange={(e) => setTier(e.target.value as Tier)} className="mt-1">
                {TIERS.map((x) => <option key={x} value={x}>{TIER_INFO[x].label}</option>)}
              </Select>
            </label>
            <label className="text-xs font-semibold text-muted">Category
              <Select value={cat} onChange={(e) => setCat(e.target.value)} className="mt-1"><option value="">None</option>{options.categories.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
            </label>
            <label className="text-xs font-semibold text-muted">Festival
              <Select value={fest} onChange={(e) => setFest(e.target.value)} className="mt-1"><option value="">None</option>{options.festivals.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
            </label>
            <label className="text-xs font-semibold text-muted">Business type
              <Select value={ind} onChange={(e) => setInd(e.target.value)} className="mt-1"><option value="">None</option>{options.industries.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>
            </label>
          </div>
          <label className="block text-xs font-semibold text-muted">Note to the creator (needed when sending back)
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="mt-1" placeholder="e.g. The photo is from Google Images. Please use your own or one from the Photos panel." />
          </label>
          <p className="text-xs text-muted">Check: is it original (not copied from Canva or Google), are the spellings right, does every image look sharp, and is there no one else's logo or brand?</p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => act("approve")} loading={busy === "approve"} disabled={!!busy || !shot || creator?.status !== "APPROVED"}>Publish as {TIER_INFO[tier].label}</Button>
            <Button variant="outline" onClick={() => act("reject")} loading={busy === "reject"} disabled={!!busy}>Send back</Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}
