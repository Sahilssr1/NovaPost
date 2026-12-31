import { z } from "zod";
import { prisma } from "@/lib/db";
import { HttpError, apiUser, handler, ok, parseBody } from "@/lib/http";
import { grievanceOfficer } from "@/lib/business";
import { emailLayout, escapeHtml, sendMail } from "@/lib/mail";
import { PRIVACY_REQUESTS, PRIVACY_REQUEST_KEYS, REPLY_DAYS } from "@/lib/privacy";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Settings → Your privacy → "Send a request". It goes to the support mailbox (Admin → Messages), where it can be
 * answered. The log keeps only the type and the number of the request, as proof of when it came in.
 */
export const POST = handler(async (req: Request) => {
  const user = await apiUser();
  const body = await parseBody(req, z.object({ type: z.enum(PRIVACY_REQUEST_KEYS), message: z.string().trim().min(10, "Tell us a little more, so we can help.").max(3000) }));
  if (!rateLimit(`privacy-request:${user.id}`, 5, 24 * 60 * 60 * 1000).ok) throw new HttpError(429, "You've sent several requests today. We'll answer those first.");
  const { email } = grievanceOfficer();
  const row = await prisma.activityLog.create({ data: { userId: user.id, action: "privacy.request", entityType: "user", entityId: user.id, meta: { type: body.type } } });
  const ref = `KLV-P-${row.id.slice(-8).toUpperCase()}`;
  const what = PRIVACY_REQUESTS[body.type].en;
  const sent = !!email && (await sendMail({
    to: email,
    replyTo: user.email,
    subject: `[Privacy request ${ref}] ${what}`,
    text: `${what}\n\nFrom: ${user.name} <${user.email}>\nRequest: ${ref}\nAnswer within ${REPLY_DAYS} days.\n\n${body.message}`,
    html: `<p><b>${escapeHtml(what)}</b></p><p>From: ${escapeHtml(user.name)} &lt;${escapeHtml(user.email)}&gt;<br>Request: ${ref}<br>Answer within ${REPLY_DAYS} days.</p><p style="white-space:pre-wrap">${escapeHtml(body.message)}</p>`,
  }));
  if (!sent) {
    await prisma.activityLog.delete({ where: { id: row.id } });
    throw new HttpError(502, email ? `We couldn't send your request just now. Please write to ${email} instead.` : "We couldn't send your request just now. Please try again later.");
  }
  void sendMail({
    to: user.email,
    subject: `We received your privacy request ${ref}`,
    text: `Hello ${user.name},\n\nWe received your request: ${what}.\nNumber: ${ref}\nWe will answer within ${REPLY_DAYS} days.\n\nKalavix`,
    html: emailLayout({ heading: "We received your request", intro: `${escapeHtml(what)}. Your request number is ${ref}. We will answer within ${REPLY_DAYS} days.` }),
  });
  return ok({ ref });
});
