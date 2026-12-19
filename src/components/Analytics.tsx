import { headers } from "next/headers";
import { isAdminHost } from "@/lib/admin-host";
import { getLocale } from "@/lib/locale";
import { CookieConsent } from "./CookieConsent";

/** The Google Analytics 4 id (e.g. G-ABC123XYZ) from GA_MEASUREMENT_ID, if it is set and valid. */
export function analyticsId(): string | null {
  const id = process.env.GA_MEASUREMENT_ID?.trim();
  return id && /^G-[A-Z0-9]{4,20}$/.test(id) ? id : null;
}

/**
 * Google Analytics 4, on when GA_MEASUREMENT_ID is set. It loads only after the visitor accepts
 * cookies in the cookie bar. Not used on the admin site.
 */
export async function Analytics() {
  const id = analyticsId();
  if (!id) return null;
  const h = await headers();
  if (isAdminHost(h.get("x-forwarded-host") ?? h.get("host"))) return null;
  return <CookieConsent gaId={id} locale={await getLocale()} />;
}
