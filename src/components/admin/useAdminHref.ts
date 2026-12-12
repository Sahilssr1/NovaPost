"use client";
import { usePathname } from "next/navigation";
import { adminHref } from "@/lib/admin-host";

/**
 * Admin pages live under /admin, except on the admin subdomain where the browser
 * address has no /admin prefix. The address bar tells us which one we're on.
 */
export function useAdminHref() {
  const onAdminHost = !usePathname().startsWith("/admin");
  return (path: string) => adminHref(path, onAdminHost);
}
