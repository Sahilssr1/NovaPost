import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/site-url";

// Built per request so the address comes from APP_URL on the server, not at build time.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/dashboard", "/editor", "/create", "/login", "/signup"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
