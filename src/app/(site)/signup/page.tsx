import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";
import { googleConfigured } from "@/lib/google";
import { getLocale } from "@/lib/locale";
import { referralText } from "@/lib/i18n-referral";
import { openInvite } from "@/lib/referral/signup";

export const metadata = { title: "Sign up", robots: { index: false } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const [locale, invite] = await Promise.all([getLocale(), searchParams.then((q) => openInvite(q.ref))]);
  const t = referralText(locale);
  const note = invite && (invite.credits ? t("su.invited", { n: invite.credits }) : t("su.invitedPartner"));
  return (
    <AuthShell title="Create your free account" sub="Free forever. No card needed.">
      <Suspense><AuthForm mode="signup" google={googleConfigured()} locale={locale} invite={invite && note ? { code: invite.code, note } : null} /></Suspense>
    </AuthShell>
  );
}
