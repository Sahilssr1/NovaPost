"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { FORMATS } from "@/lib/design/formats";
import { LogoMark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

/** Creates a design (from a template, a format, or custom size) via POST — never on GET — then opens the editor. */
export function CreateDesign() {
  const sp = useSearchParams();
  const router = useRouter();
  const template = sp.get("template");
  const format = sp.get("format");
  const [error, setError] = useState<ApiError | null>(null);
  const [custom, setCustom] = useState({ w: 1080, h: 1080 });
  const started = useRef(false);

  const create = async (body: Record<string, unknown>) => {
    setError(null);
    try {
      const r = await api<{ design: { id: string } }>("/api/designs", { method: "POST", json: body });
      router.replace(`/editor/${r.design.id}`);
    } catch (e) {
      setError(e as ApiError);
    }
  };

  useEffect(() => {
    if (started.current) return;
    if (template) {
      started.current = true;
      create({ templateId: template });
    } else if (format && FORMATS.some((f) => f.key === format)) {
      started.current = true;
      create({ format });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, format]);

  if ((template || format) && !error) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper">
        <div className="text-center">
          <LogoMark className="mx-auto size-14 animate-bounce" />
          <p className="mt-4 flex items-center justify-center gap-2 font-semibold"><Loader2 className="size-4 animate-spin" /> Preparing your canvas…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/dashboard" className="text-sm font-semibold text-muted hover:text-ink">← Back to dashboard</Link>
        <h1 className="mt-4 font-display text-4xl font-extrabold">Start a new design</h1>
        {error && (
          <div className="mt-6 rounded-2xl bg-red-50 p-4 text-red-800" role="alert">
            <p className="font-semibold">{error.message}</p>
            {error.status === 402 && <Link href="/pricing" className="mt-1 inline-block font-bold underline">See plans</Link>}
          </div>
        )}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {FORMATS.map((f) => (
            <button key={f.key} onClick={() => create({ format: f.key })} className="rounded-2xl p-4 text-left text-[#101828] transition hover:-translate-y-0.5 hover:shadow-card" style={{ background: f.tint }}>
              <p className="font-bold">{f.name}</p>
              <p className="text-xs opacity-65">{f.width} × {f.height}{f.video ? " · video" : ""}</p>
            </button>
          ))}
        </div>
        <form
          className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            create({ format: "custom", width: custom.w, height: custom.h, title: `Custom ${custom.w}×${custom.h}` });
          }}
        >
          <p className="w-full font-bold">Custom size (px)</p>
          <label className="text-sm">Width<Input type="number" min={16} max={8000} value={custom.w} onChange={(e) => setCustom({ ...custom, w: Number(e.target.value) })} className="mt-1 w-32" /></label>
          <label className="text-sm">Height<Input type="number" min={16} max={8000} value={custom.h} onChange={(e) => setCustom({ ...custom, h: Number(e.target.value) })} className="mt-1 w-32" /></label>
          <Button type="submit">Create</Button>
        </form>
      </div>
    </div>
  );
}
