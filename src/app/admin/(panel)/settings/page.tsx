import { googleConfigured } from "@/lib/google";
import { prisma } from "@/lib/db";
import { requireFullAdmin } from "@/lib/auth";
import { getFlags } from "@/lib/settings";
import { aiConfigured } from "@/lib/ai";
import { razorpayConfigured } from "@/lib/razorpay";
import { removerConfigured, removerUp } from "@/lib/remover";
import { providerStatus } from "@/lib/assets/providers";
import { PageHead, Panel } from "@/components/admin/ui";
import { FlagsForm } from "@/components/admin/FlagsForm";
import { CreditsForm } from "@/components/admin/CreditsForm";
import { getCreditConfig } from "@/lib/credits";

export const metadata = { title: "Settings" };
const KEY_NAMES: Record<string, string> = { pixabay: "PIXABAY_API_KEY", unsplash: "UNSPLASH_ACCESS_KEY", pexels: "PEXELS_API_KEY" };
export const dynamic = "force-dynamic";

function Row({ name, ok, okText = "Connected", offText, where }: { name: string; ok: boolean; okText?: string; offText: string; where?: string }) {
  return (
    <li className="grid grid-cols-[6.75rem_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 py-3">
      <span className={`inline-flex items-center gap-1.5 justify-self-start whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-mint-soft text-[#0F6B4F]" : "bg-ink/5 text-muted"}`}>
        <span className={`size-1.5 rounded-full ${ok ? "bg-[#12B76A]" : "bg-muted"}`} aria-hidden />
        {ok ? okText : "Off"}
      </span>
      <span className="font-semibold">{name}</span>
      {!ok && <span className="col-start-2 text-xs text-muted">{offText}{where && <> — set <code className="break-words rounded bg-ink/5 px-1">{where}</code> in .env</>}</span>}
    </li>
  );
}

export default async function AdminSettingsPage() {
  await requireFullAdmin();
  const [flags, creditCfg, uploads, assets, remover] = await Promise.all([getFlags(), getCreditConfig(), prisma.upload.aggregate({ _sum: { size: true }, _count: true }), prisma.asset.count(), removerUp()]);
  const providers = providerStatus();
  const mb = ((uploads._sum.size ?? 0) / 1024 / 1024).toFixed(1);
  return (
    <>
      <PageHead title="Settings" sub="Switch features on or off for everyone, and see which services are connected." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Panel title="Features">
            <FlagsForm initial={flags} aiReady={aiConfigured().text} />
          </Panel>
          <Panel title="Download credits">
            <CreditsForm initial={creditCfg} />
          </Panel>
        </div>
        <div className="space-y-4">
          <Panel title="Connected services">
            <ul className="divide-y divide-line text-sm">
              <Row name="Continue with Google" ok={googleConfigured()} offText="Google button is hidden on log in / sign up" where="GOOGLE_CLIENT_ID / _SECRET" />
              <Row name="Razorpay payments" ok={razorpayConfigured()} offText="Paid plans can't be bought yet" where="RAZORPAY_KEY_ID / _SECRET" />
              <Row name="Razorpay webhook" ok={!!process.env.RAZORPAY_WEBHOOK_SECRET} offText="Payments still work; webhook adds a safety check" where="RAZORPAY_WEBHOOK_SECRET" />
              <Row name="AI (Claude)" ok={aiConfigured().text} offText="AI writer and AI poster are hidden" where="ANTHROPIC_API_KEY" />
              <Row name="Background remover" ok={remover} okText="Running" offText={removerConfigured() ? "Not answering. On the server: docker compose up -d remover" : "Remove-background button is hidden"} where={removerConfigured() ? undefined : "REMOVER_URL"} />
              {providers.map((p) => (
                <Row key={p.id} name={`${p.name} photos`} ok={p.enabled} okText={p.needsKey ? "Connected" : "Free · no key"} offText="Not shown in the Photos tab" where={p.needsKey ? KEY_NAMES[p.id] ?? `${p.id.toUpperCase()}_API_KEY` : undefined} />
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">Keys live in the server’s .env file. After changing it, restart the app (docker compose up -d app).</p>
          </Panel>
          <Panel title="Storage">
            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">User uploads</dt>
                <dd className="font-display text-xl font-bold tabular-nums">{uploads._count}</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">Upload space</dt>
                <dd className="font-display text-xl font-bold tabular-nums">{mb} MB</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">Stock assets</dt>
                <dd className="font-display text-xl font-bold tabular-nums">{assets}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
