import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { googleConfigured } from "@/lib/google";

export const metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <AuthShell title="Welcome back" sub="Log in to continue designing.">
      <Suspense><AuthForm mode="login" google={googleConfigured()} /></Suspense>
    </AuthShell>
  );
}
