import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/site-url";

// Built per request so the address comes from APP_URL on the server, not at build time.
export const dynamic = "force-dynamic";

/**
 * Open to search engines and AI assistants alike ("*"): being quoted by them brings visitors.
 * Log-in, sign-up and shared designs are kept out by a "noindex" on the page. They must not be listed here, because a
 * crawler that may not open a page never sees its "noindex".
 */
export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    // the longer rule wins, so template pictures and icons stay visible although the rest of /api is closed
    rules: [{ userAgent: "*", allow: ["/", "/api/templates", "/api/icons/"], disallow: ["/api/", "/admin", "/dashboard", "/editor", "/create", "/invoice"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
