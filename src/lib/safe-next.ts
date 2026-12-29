/**
 * Where to go after logging in. Only a page of this website is accepted. The address is read the way a browser reads it,
 * because "/\\other.site" and "/<tab>/other.site" look like pages here but open another website.
 */
export function safeNext(next: string | null | undefined, home = "/dashboard"): string {
  if (!next || !next.startsWith("/")) return home;
  try {
    const base = "http://here.invalid";
    const u = new URL(next, base);
    const path = u.pathname + u.search + u.hash;
    return u.origin === base && !path.startsWith("//") ? path : home;
  } catch {
    return home;
  }
}
