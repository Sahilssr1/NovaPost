import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { googleConfigured } from "@/lib/google";
import { headers } from "next/headers";
import { isAdminHost } from "@/lib/admin-host";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const h = await headers();
  // On admin.kalavix.in there is no /dashboard: the admin Overview is "/".
  const home = isAdminHost(h.get("x-forwarded-host") ?? h.get("host")) ? "/" : "/dashboard";
  if (await getCurrentUser()) {
    const next = (await searchParams).next;
    redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : home);
  }
  return (
    <AuthShell title="Welcome back" sub="Log in to continue designing.">
      <Suspense><AuthForm mode="login" google={googleConfigured()} home={home} /></Suspense>
    </AuthShell>
  );
}
