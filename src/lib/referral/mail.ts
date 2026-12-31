import "server-only";
import { prisma } from "../db";
import { emailLayout, escapeHtml, sendMail } from "../mail";
import { firstName } from "../person-name";
import { appUrl } from "../site-url";

export const PAGES = { REFER: "/dashboard/refer", AFFILIATE: "/dashboard/refer/affiliate", AMBASSADOR: "/dashboard/refer/ambassador" } as const;

/** A short status email about one of the programmes. Sent in the background; never carries PAN, UPI ID or bank details. */
export function mailUser(userId: string, subject: string, lines: string[], page: keyof typeof PAGES) {
  void (async () => {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true, status: true } });
    if (!u || u.status !== "ACTIVE") return;
    const url = `${appUrl()}${PAGES[page]}`;
    const all = [`Hi ${firstName(u.name)},`, ...lines];
    await sendMail({ to: u.email, subject, text: `${all.join("\n\n")}\n\n${url}`, html: emailLayout({ heading: subject, intro: all.map((l) => escapeHtml(l)).join("<br><br>"), button: { label: "Open my dashboard", url } }) });
  })().catch((e) => console.error("[referral] email not sent:", (e as Error).message));
}
