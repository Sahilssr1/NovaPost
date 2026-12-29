"use client";
import { createContext, useContext } from "react";
import type { BrandKit } from "./ops";

export type LeftTab = "templates" | "text" | "elements" | "uploads" | "photos" | "background" | "brand" | "layers" | "ai";

/** True when the server has an AI key (text AI or background removal). AI buttons are hidden until then. */
export const aiOn = (ai: AiStatus | null) => !!ai && (ai.features.text || ai.features.captions || ai.features.poster || ai.features.backgroundRemoval);

export type AiStatus = {
  features: { poster: boolean; captions: boolean; text: boolean; backgroundRemoval: boolean; resize: boolean; enhance: boolean };
  credits: { used: number; limit: number } | null;
};

export type EditorCtxValue = {
  /** design id (user mode) or template id (admin mode) */
  id: string;
  mode: "design" | "template";
  title: string;
  setTitle: (t: string) => void;
  kits: BrandKit[];
  activeKit: BrandKit | null;
  setActiveKit: (id: string) => void;
  reloadKits: () => void;
  brandColors: string[];
  ai: AiStatus | null;
  tab: LeftTab | null;
  openTab: (t: LeftTab | null) => void;
  /** when set, choosing an image in Uploads/Photos replaces this element's src */
  replaceTarget: string | null;
  setReplaceTarget: (id: string | null) => void;
  /** opens the panel with all settings (it is hidden on phones and tablets) */
  openProps: () => void;
  /** opens Photos and searches for this */
  openPhotos: (query: string) => void;
  photoQuery: string;
};

export const EditorCtx = createContext<EditorCtxValue | null>(null);

export function useEditorCtx() {
  const v = useContext(EditorCtx);
  if (!v) throw new Error("EditorCtx missing");
  return v;
}
