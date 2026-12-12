/** Shared (server + client) helper: thumbnail URL for a template. */
export function thumbSrc(t: { id: string; thumbnailUrl: string | null; updatedAt: string | Date }) {
  return t.thumbnailUrl ?? `/api/templates/${t.id}/preview?w=480&v=${new Date(t.updatedAt).getTime()}`;
}
