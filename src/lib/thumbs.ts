/** Shared (server + client) helper: thumbnail URL for a template. `f` = PREVIEW_VERSION in design/svg-fonts.ts: change both together. */
export function thumbSrc(t: { id: string; thumbnailUrl: string | null; updatedAt: string | Date }) {
  return t.thumbnailUrl ?? `/api/templates/${t.id}/preview?w=480&f=2&v=${new Date(t.updatedAt).getTime()}`;
}
