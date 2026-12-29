import type Konva from "konva";

/** Shared handles for exporters and panels (the stage itself lives inside Canvas). */
export const editorRuntime = {
  stage: null as Konva.Stage | null,
  contentLayer: null as Konva.Layer | null,
  uiLayer: null as Konva.Layer | null,
  /** page origin in stage coordinates */
  origin: { x: 0, y: 0 },
};
