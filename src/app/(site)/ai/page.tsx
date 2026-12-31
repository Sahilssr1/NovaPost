import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Captions, Eraser, Maximize2, Languages, Layers, Sparkles } from "lucide-react";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { aiConfigured } from "@/lib/ai";
import { AIStudio } from "@/components/ai/AIStudio";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = pageMeta({ title: "AI Design", description: "Generate editable posters, captions and copy with AI.", path: "/ai", index: FEATURES.aiDesign });
export const dynamic = "force-dynamic";

export default async function AIPage() {
  if (!FEATURES.aiDesign) notFound(); // hidden until AI is set up (src/lib/features.ts)
  const user = await getCurrentUser();
  const cfg = aiConfigured();
  const features = [
    { icon: <Sparkles />, title: "Poster from a prompt", body: "Describe it in English or Hindi; get three editable layouts.", on: cfg.text },
    { icon: <Captions />, title: "Captions & hashtags", body: "Ready-to-post captions for Instagram, WhatsApp and more — inside the editor.", on: cfg.text },
    { icon: <Languages />, title: "Rewrite & translate", body: "Make text shorter, punchier, festive, or switch between Hindi and English.", on: cfg.text },
    { icon: <Eraser />, title: "Background removal", body: "Cut out products and people in one click (remove.bg).", on: cfg.backgroundRemoval },
    { icon: <Maximize2 />, title: "Magic resize", body: "Turn a post into a story, banner or thumbnail — layout adapts automatically.", on: true },
    { icon: <Layers />, title: "Image enhance", body: "Brightness, contrast, blur and black & white adjustments for photos.", on: true },
  ];
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-10 sm:px-6">
      <div className="mb-10 max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral">AI Design</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">Type an idea. <span className="text-brand">Get a design.</span></h1>
        <p className="mt-3 text-lg text-muted">AI writes the copy and picks the style; Kalavix builds a real, layered design you can edit like any template.</p>
      </div>
      <AIStudio loggedIn={!!user} />
      <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-3xl border border-line bg-white p-6">
            <div className="flex items-center justify-between">
              <div className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand [&_svg]:size-6">{f.icon}</div>
              {f.on ? <Badge tone="mint">Available</Badge> : <Badge tone="neutral">Needs API key</Badge>}
            </div>
            <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
            <p className="mt-1 text-sm text-muted">{f.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
