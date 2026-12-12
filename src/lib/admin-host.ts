/**
 * Optional admin subdomain. Set ADMIN_HOST (e.g. "admin.kalavix.in") and the
 * admin panel is served at its root: admin.kalavix.in/templates instead of
 * kalavix.in/admin/templates. Unset (local dev): everything stays under /admin.
 * Edge-safe: used by middleware.
 */
export const ADMIN_HOST = (process.env.ADMIN_HOST ?? "").trim().toLowerCase();

export const isAdminHost = (host: string | null | undefined) => !!ADMIN_HOST && !!host && host.toLowerCase() === ADMIN_HOST;

/** "/admin/templates" → "/templates" when the page is shown on the admin subdomain. */
export function adminHref(path: string, onAdminHost: boolean) {
  if (!onAdminHost) return path;
  return path.replace(/^\/admin(?=\/|\?|$)/, "") || "/";
}
