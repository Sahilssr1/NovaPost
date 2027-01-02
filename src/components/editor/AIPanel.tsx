"use client";
import { useState } from "react";
import { Copy, Loader2, Sparkles, KeyRound, Maximize2, Eraser } from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";

const GOALS = [
  { id: "punchier", label: "Punchier" },
  { id: "shorter", label: "Shorter" },
  { id: "headline", label: "Headline" },
  { id: "festive", label: "Festive" },
  { id: "formal", label: "Formal" },
  { id: "hindi", label: "हिंदी में" },
  { id: "english", label: "In English" },
] as const;

function NotConnected({ what, env }: { what: string; env: string }) {
  return (
    <div className="flex gap-2 rounded-xl bg-paper p-3 text-xs text-ink/80 ring-1 ring-line">
      <KeyRound className="mt-0.5 size-4 shrink-0 text-muted" />
      <p>
        {what} isn&apos;t connected yet. Add <code className="rounded bg-ink/5 px-1">{env}</code> to <code className="rounded bg-ink/5 px-1">.env</code> and restart the server to turn it on.
      </p>
    </div>
  );
}

export function AIPanel() {
  const { ai, title } = useEditorCtx();
  const toast = useToast();
  const page = useEditor((s) => s.doc.pages[s.pageIndex]);
  const selected = useEditor((s) => s.selected);
  const sel = page.elements.find((e) => selected.length === 1 && e.id === selected[0]);
  const text = sel?.type === "text" ? sel : null;
  const img = sel?.type === "image" ? sel : null;

  const [busy, setBusy] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [ctxText, setCtxText] = useState("");
  const [platform, setPlatform] = useState("Instagram");
  const [tone, setTone] = useState("friendly");
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [captions, setCaptions] = useState<{ text: string; hashtags: string[] }[]>([]);

  if (!ai) return <Loader2 className="mx-auto size-5 animate-spin text-muted" />;

  const rewrite = async (goal: string) => {
    if (!text) return;
    setBusy(goal);
    setSuggestions([]);
    try {
      const r = await api<{ suggestions: string[] }>("/api/ai/text", { method: "POST", json: { text: text.text, goal } });
      setSuggestions(r.suggestions);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  const designText = () =>
    page.elements
      .filter((e) => e.type === "text" && !e.role)
      .map((e) => (e.type === "text" ? e.text : ""))
      .join(" · ")
      .slice(0, 600);

  const makeCaptions = async () => {
    const context = (ctxText.trim() || `${title}. ${designText()}`).slice(0, 1500);
    if (context.length < 3) return toast.info("Describe your post first.");
    setBusy("captions");
    try {
      const r = await api<{ captions: { text: string; hashtags: string[] }[] }>("/api/ai/captions", { method: "POST", json: { context, platform, tone, lang } });
      setCaptions(r.captions);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  const removeBg = async () => {
    if (!img) return;
    setBusy("bg");
    try {
      const r = await api<{ upload: { url: string } }>("/api/ai/remove-bg", { method: "POST", json: { src: img.src } });
      useEditor.getState().updateElements([img.id], { src: r.upload.url });
      toast.success("Background removed");
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {ai.credits && (
        <p className="text-xs text-muted">
          AI credits this month: <strong className="text-ink">{ai.credits.used}</strong> / {ai.credits.limit}
        </p>
      )}

      <section className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="size-4 text-brand" /> Rewrite text</h3>
        {!ai.features.text ? (
          <NotConnected what="AI writing" env="ANTHROPIC_API_KEY" />
        ) : !text ? (
          <p className="text-xs text-muted">Select a text element on the page to rewrite it.</p>
        ) : (
          <>
            <p className="line-clamp-2 rounded-lg bg-paper px-2.5 py-2 text-xs ring-1 ring-line">{text.text}</p>
            <div className="flex flex-wrap gap-1.5">
              {GOALS.map((g) => (
                <button key={g.id} type="button" disabled={!!busy} onClick={() => rewrite(g.id)} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-line hover:ring-brand disabled:opacity-50">
                  {busy === g.id && <Loader2 className="size-3 animate-spin" />}
                  {g.label}
                </button>
              ))}
            </div>
            {suggestions.map((s, i) => (
              <button key={i} type="button" onClick={() => useEditor.getState().updateElements([text.id], { text: s })} className="block w-full rounded-lg bg-brand/5 px-3 py-2 text-left text-sm hover:bg-brand/10">
                {s}
              </button>
            ))}
          </>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Caption & hashtags</h3>
        {!ai.features.captions ? (
          <NotConnected what="AI captions" env="ANTHROPIC_API_KEY" />
        ) : (
          <>
            <textarea value={ctxText} onChange={(e) => setCtxText(e.target.value)} rows={3} placeholder="What is this post about? (leave empty to use the text in your design)" className="w-full rounded-lg border border-line px-2.5 py-2 text-sm outline-none focus:border-brand" aria-label="Post description" />
            <div className="grid grid-cols-3 gap-1.5">
              <select aria-label="Platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className="rounded-lg border border-line bg-white px-1.5 py-1.5 text-xs">
                {["Instagram", "Facebook", "WhatsApp", "LinkedIn", "X"].map((p) => <option key={p}>{p}</option>)}
              </select>
              <select aria-label="Tone" value={tone} onChange={(e) => setTone(e.target.value)} className="rounded-lg border border-line bg-white px-1.5 py-1.5 text-xs capitalize">
                {["friendly", "professional", "festive", "fun", "urgent"].map((p) => <option key={p}>{p}</option>)}
              </select>
              <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as "en" | "hi")} className="rounded-lg border border-line bg-white px-1.5 py-1.5 text-xs">
                <option value="en">English</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>
            <button type="button" disabled={busy === "captions"} onClick={makeCaptions} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2 text-sm font-semibold text-white disabled:opacity-60">
              {busy === "captions" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Write captions
            </button>
            {captions.map((c, i) => {
              const full = `${c.text}\n\n${c.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}`;
              return (
                <div key={i} className="rounded-xl bg-paper p-3 text-sm ring-1 ring-line">
                  <p className="whitespace-pre-line">{c.text}</p>
                  <p className="mt-1.5 text-xs text-brand">{c.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}</p>
                  <button type="button" onClick={() => navigator.clipboard.writeText(full).then(() => toast.success("Caption copied"))} className="mt-2 flex items-center gap-1 text-xs font-semibold text-ink/70 hover:text-ink">
                    <Copy className="size-3.5" /> Copy
                  </button>
                </div>
              );
            })}
          </>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Image tools</h3>
        {!ai.features.backgroundRemoval ? (
          <NotConnected what="Background removal" env="REMOVER_URL" />
        ) : !img ? (
          <p className="text-xs text-muted">Select an image you uploaded to remove its background.</p>
        ) : (
          <button type="button" disabled={busy === "bg" || !img.src.startsWith("/uploads/users/")} onClick={removeBg} className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold ring-1 ring-line hover:ring-brand disabled:opacity-50">
            {busy === "bg" ? <Loader2 className="size-4 animate-spin" /> : <Eraser className="size-4" />} Remove background{ai.removeBgCost ? ` · ${ai.removeBgCost} credit${ai.removeBgCost === 1 ? "" : "s"}` : ""}
          </button>
        )}
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("np:resize"))} className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold ring-1 ring-line hover:ring-brand">
          <Maximize2 className="size-4" /> Magic resize (no AI needed)
        </button>
      </section>
    </div>
  );
}
