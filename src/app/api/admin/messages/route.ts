import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { logActivity } from "@/lib/activity";
import { markUnread, readMail, replyMail } from "@/lib/mailbox";

const uid = z.number().int().min(1).max(4_294_967_295);

/** Open an email, mark it as unread again, or answer it. Full admins only. */
export const POST = handler(async (req: Request) => {
  const admin = await apiAdmin();
  const b = await parseBody(req, z.discriminatedUnion("action", [
    z.object({ action: z.literal("read"), folder: z.enum(["inbox", "sent"]), uid }),
    z.object({ action: z.literal("unread"), uid }),
    z.object({ action: z.literal("reply"), uid, text: z.string().trim().min(2, "Write a reply first.").max(20_000), key: z.string().regex(/^[\w-]{16,64}$/) }),
  ]));
  if (b.action === "read") {
    const mail = await readMail(b.folder, b.uid);
    const user = mail.from.email && b.folder === "inbox"
      ? await prisma.user.findUnique({ where: { email: mail.from.email.toLowerCase() }, select: { name: true, subscriptions: { where: { status: "ACTIVE", currentPeriodEnd: { gt: new Date() } }, take: 1, select: { plan: { select: { name: true } } } } } })
      : null;
    return ok({ ...mail, customer: user && { name: user.name, plan: user.subscriptions[0]?.plan.name ?? "Free" } });
  }
  if (b.action === "unread") {
    await markUnread(b.uid);
    return ok({ ok: true });
  }
  const r = await replyMail(b.uid, b.text, b.key);
  await logActivity(admin.id, "admin.message.reply", "message", String(b.uid)); // never the text or the address
  return ok(r);
});
