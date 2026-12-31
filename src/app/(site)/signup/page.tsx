import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { googleConfigured } from "@/lib/google";
import { getLocale } from "@/lib/locale";

export const metadata = { title: "Sign up", robots: { index: false } };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <AuthShell title="Create your free account" sub="Free forever. No card needed.">
      <Suspense><AuthForm mode="signup" google={googleConfigured()} locale={await getLocale()} /></Suspense>
    </AuthShell>
  );
}
