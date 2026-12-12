import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm, AuthShell } from "@/components/auth/AuthForm";

export const metadata = { title: "Sign up" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <AuthShell title="Create your free account" sub="Free forever. No card needed.">
      <Suspense><AuthForm mode="signup" /></Suspense>
    </AuthShell>
  );
}
