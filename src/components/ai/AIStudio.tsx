"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Wand2, Sparkles, PlugZap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/client";
import { designToSvg } from "@/lib/design/svg";
import type { DesignDoc } from "@/lib/design/types";
import { FORMATS } from "@/lib/design/formats";

type Status = { features: Record<string, boolean>; configured: { text: boolean; backgroundRemoval: boolean }; credits: { used: number; limit: number } | null; model: string | null };
type Gen = { title: string; format: string; data: DesignDoc };

const IDEAS = [
  "Diwali sale for my saree shop, 30% off on silk sarees",
  "Republic Day wishes from a coaching institute",
  "Grand opening of a South Indian restaurant in Pune",
  "Eid Mubarak greeting for a mobile shop",
  "Admission open poster for a play school, Hindi",
];

export function AIStudio({ loggedIn }: { loggedIn: boolean }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [prompt, setPrompt] = useState("");
  const [format, setFormat] = useState("instagram-post");
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [kind, setKind] = useState<"general" | "festival" | "business">("general");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Gen[]>([]);
  const [opening, setOpening] = useState<number | null>(null);
  const toast = useToast();
  const router = useRouter();

  useEffect(() => {
    api<Status>("/api/ai/status").then(setStatus).catch(() => setStatus(null));
  }, []);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedIn) return router.push("/signup?next=/ai");
    setLoading(true);
    setResults([]);
    try {
      const r = await api<{ designs: Gen[] }>("/api/ai/poster", { method: "POST", json: { prompt, format, lang, kind, count: 3 } });
      setResults(r.designs);
      setStatus((s) => (s?.credits ? { ...s, credits: { ...s.credits, used: s.credits.used + 1 } } : s));
    } catch (err) {
      toast.error(err);
    } finally {
      setLoading(false);
    }
  };

  const open = async (g: Gen, i: number) => {
    setOpening(i);
    try {
      const r = await api<{ design: { id: string } }>("/api/designs", { method: "POST", json: { data: g.data, title: g.title, format: g.format } });
      router.push(`/editor/${r.design.id}`);
    } catch (err) {
      toast.error(err);
      setOpening(null);
    }
  };

  const previews = useMemo(() => results.map((g) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(designToSvg(g.data, { maxWidth: 520 }))}`), [results]);
  const enabled = status?.features.poster;

  return (
    <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
      <form onSubmit={generate} className="h-fit rounded-[2rem] bg-white p-6 shadow-card ring-1 ring-ink/5">
        {status && !status.configured.text && (
          <div className="mb-5 flex gap-3 rounded-2xl bg-sun-soft p-4 text-sm text-[#5A4500]">
            <PlugZap className="size-5 shrink-0" />
            <p><strong>AI is not connected yet.</strong> An administrator needs to add an <code className="rounded bg-white/70 px-1">ANTHROPIC_API_KEY</code> to the server&apos;s <code className="rounded bg-white/70 px-1">.env</code> file. Until then, generation is switched off — nothing here is simulated.</p>
          </div>
        )}
        <label htmlFor="ai-prompt" className="text-sm font-bold">Describe your poster</label>
        <Textarea id="ai-prompt" rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. Holi offer for my sweet shop — 20% off on gujiya boxes, order on WhatsApp" className="mt-2" maxLength={600} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {IDEAS.map((i) => (
            <button key={i} type="button" onClick={() => setPrompt(i)} className="rounded-full bg-paper px-2.5 py-1 text-xs font-medium text-ink/70 hover:bg-brand-soft hover:text-brand">{i.split(",")[0]}</button>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <label className="text-sm font-bold">Size
            <Select value={format} onChange={(e) => setFormat(e.target.value)} className="mt-1.5">
              {FORMATS.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
            </Select>
          </label>
          <label className="text-sm font-bold">Language
            <Select value={lang} onChange={(e) => setLang(e.target.value as "en" | "hi")} className="mt-1.5">
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </Select>
          </label>
          <label className="col-span-2 text-sm font-bold">Type
            <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="mt-1.5">
              <option value="general">General</option>
              <option value="festival">Festival greeting</option>
              <option value="business">Business promotion</option>
            </Select>
          </label>
        </div>
        <Button type="submit" size="lg" variant="coral" className="mt-6 w-full" loading={loading} disabled={!!status && !enabled || prompt.trim().length < 5}>
          <Wand2 className="size-5" /> Generate 3 designs
        </Button>
        {status?.credits && <p className="mt-3 text-center text-xs text-muted">{Math.max(0, status.credits.limit - status.credits.used)} of {status.credits.limit} AI credits left this month</p>}
        {status?.model && <p className="mt-1 text-center text-xs text-muted">Copy by {status.model} · layouts by Kalavix</p>}
      </form>

      <div>
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton aspect-square rounded-3xl" />)}</div>
        ) : results.length ? (
          <div className="grid gap-5 sm:grid-cols-3">
            {results.map((g, i) => (
              <div key={i} className="overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-ink/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previews[i]} alt={g.title} className="w-full" style={{ aspectRatio: `${g.data.width}/${g.data.height}` }} />
                <div className="p-3">
                  <Button className="w-full" size="sm" loading={opening === i} onClick={() => open(g, i)}>Edit this design</Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid h-full min-h-80 place-items-center rounded-[2rem] border-2 border-dashed border-line bg-white/50 p-10 text-center">
            <div>
              <Sparkles className="mx-auto size-10 text-coral" />
              <p className="mt-3 font-display text-xl font-bold">Your AI designs will appear here</p>
              <p className="mt-1 text-muted">Every result is fully editable — change any word, colour or photo.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
