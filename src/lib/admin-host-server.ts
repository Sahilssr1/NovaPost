import "server-only";
import { headers } from "next/headers";
import { adminHref, isAdminHost } from "./admin-host";

/** Whether this request came in on the admin subdomain, plus a link helper for it. */
export async function adminLinks() {
  const h = await headers();
  const on = isAdminHost(h.get("x-forwarded-host") ?? h.get("host"));
  return { onAdminHost: on, href: (path: string) => adminHref(path, on), siteUrl: on ? process.env.APP_URL || "/" : "/" };
}
