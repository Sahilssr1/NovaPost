"use client";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { EditorProps } from "./Editor";

// Konva touches `window`, so the editor only renders in the browser.
const Editor = dynamic(() => import("./Editor").then((m) => m.Editor), {
  ssr: false,
  loading: () => (
    <div className="grid h-dvh place-items-center bg-paper">
      <div className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="size-5 animate-spin text-brand" /> Opening editor…
      </div>
    </div>
  ),
});

export function EditorLoader(props: EditorProps) {
  return <Editor key={props.id} {...props} />;
}
