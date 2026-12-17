import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/PasswordResetForms";

// the token is in the URL: never index it or send it to other sites
export const metadata: Metadata = { title: "Set a new password", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[A-Za-z0-9_-]{20,200}$/.test(token);
  return (
    <AuthShell title="Set a new password" sub="Choose a password you haven't used before.">
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="space-y-4 text-center">
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">This reset link is incomplete. Open the link from your email again, or request a new one.</p>
          <Link href="/forgot-password" className="inline-flex rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-deep">Send me a new link</Link>
        </div>
      )}
    </AuthShell>
  );
}
