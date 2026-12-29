import "server-only";
import { prisma } from "./db";
import { appUrl } from "./site-url";
import { emailLayout, escapeHtml, mailConfigured, sendMail } from "./mail";
import { firstName } from "./person-name";

/** Plans don't renew on their own, so we email once, a few days before a plan ends. */
export const REMIND_DAYS_BEFORE = 3;
const DAY = 24 * 60 * 60 * 1000;

const fmtDate = (d: Date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(d);

/** Sends "your plan ends soon" emails that are due. Safe to run often: each plan period gets one email. */
export async function sendPlanReminders(now = new Date()) {
  // also tidy up sign-up codes nobody used (older than a day)
  await prisma.signupCode.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - DAY) } } }).catch(() => undefined);
  if (!mailConfigured()) return { sent: 0 };

  const due = await prisma.subscription.findMany({
    where: { status: "ACTIVE", reminderSentAt: null, currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + REMIND_DAYS_BEFORE * DAY) }, user: { status: "ACTIVE" } },
    include: { plan: { select: { name: true, code: true } }, user: { select: { id: true, email: true, name: true } } },
    take: 200,
  });
  let sent = 0;
  for (const s of due) {
    // a newer plan bought since then means there's nothing to remind about
    const newer = await prisma.subscription.findFirst({ where: { userId: s.userId, status: "ACTIVE", currentPeriodEnd: { gt: s.currentPeriodEnd } }, select: { id: true } });
    if (!newer) {
      const first = firstName(s.user.name);
      const url = `${appUrl()}/dashboard/subscription`;
      const days = Math.max(1, Math.ceil((s.currentPeriodEnd.getTime() - now.getTime()) / DAY));
      const when = fmtDate(s.currentPeriodEnd);
      const ok = await sendMail({
        to: s.user.email,
        subject: `Your Kalavix ${s.plan.name} plan ends ${days === 1 ? "tomorrow" : `in ${days} days`}`,
        text: `Hi ${first},\n\nYour Kalavix ${s.plan.name} plan ends on ${when}. Plans don't renew on their own, so nothing will be charged.\n\nTo keep your monthly credits and templates, renew here:\n${url}\n\nCredits you bought yourself never expire, and your designs stay saved either way.\n\n— Kalavix`,
        html: emailLayout({
          heading: `Your ${escapeHtml(s.plan.name)} plan ends ${days === 1 ? "tomorrow" : `in ${days} days`}`,
          intro: `Hi ${escapeHtml(first)},<br>Your Kalavix <b>${escapeHtml(s.plan.name)}</b> plan ends on <b>${when}</b>. Plans don't renew on their own, so nothing will be charged.<br><br>Renew to keep your monthly credits and templates.`,
          button: { label: "Renew my plan", url },
          after: "Credits you bought yourself never expire, and your designs stay saved either way.",
        }),
      });
      if (!ok) continue; // try again next round
      sent++;
    }
    await prisma.subscription.update({ where: { id: s.id }, data: { reminderSentAt: now } });
  }
  return { sent };
}
