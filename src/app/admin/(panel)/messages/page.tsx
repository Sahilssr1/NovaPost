import { requireFullAdmin } from "@/lib/auth";
import { mailboxAddress, mailboxConfigured } from "@/lib/mailbox";
import { PageHead, Panel } from "@/components/admin/ui";
import { MessagesAdmin } from "@/components/admin/MessagesAdmin";

export const metadata = { title: "Messages" };

export default async function AdminMessagesPage() {
  await requireFullAdmin();
  const on = mailboxConfigured();
  return (
    <>
      <PageHead title="Messages" sub={on ? `Emails people sent to ${mailboxAddress()}. Read and answer them here.` : "Emails people sent you."} />
      {on ? <MessagesAdmin /> : (
        <Panel title="The mailbox isn't connected yet">
          <p className="text-sm text-muted">Messages uses the same email settings as the emails Kalavix sends (SMTP_HOST, SMTP_USER and SMTP_PASS in the server’s .env file). Add them and restart the app.</p>
        </Panel>
      )}
    </>
  );
}
