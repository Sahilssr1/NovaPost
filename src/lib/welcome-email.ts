import "server-only";
import { appUrl } from "./site-url";
import { escapeHtml, sendMail } from "./mail";
import { brandedEmail, emailButton } from "./email-brand";
import { firstName } from "./person-name";

/** Sent once, right after a new account is created (email code or Google). Never throws. */
export async function sendWelcomeEmail({ email, name, credits }: { email: string; name: string; credits: number }) {
  try {
    const site = appUrl();
    const first = firstName(name);
    const support = process.env.SUPPORT_EMAIL || "support@kalavix.in";
    const creditLine = credits > 0 ? `You have <b style="color:#101828">${credits} free credits</b> to download your first designs.` : "You can start designing right away.";
    const step = (n: number, title: string, text: string) => `<tr>
  <td valign="top" style="padding:0 14px 16px 0"><div style="width:32px;height:32px;line-height:32px;border-radius:50%;background:#F1EDFD;color:#5B3BD6;font-weight:bold;font-size:15px;text-align:center">${n}</div></td>
  <td valign="top" style="padding:4px 0 16px"><div style="font-size:16px;font-weight:bold;color:#101828">${title}</div><div style="margin-top:3px;font-size:14px;line-height:1.5;color:#667085">${text}</div></td>
</tr>`;

    const html = brandedEmail({
      to: email,
      preheader: credits > 0 ? `Your ${credits} free credits are ready. Make your first post in minutes.` : "Make your first post in minutes.",
      body: `<p style="margin:0;font-size:24px;font-weight:bold;color:#101828">Welcome to Kalavix, ${escapeHtml(first)}!</p>
  <p style="margin:14px 0 0;font-size:16px;line-height:1.6">Your account is ready. ${creditLine}</p>
  <p style="margin:22px 0 14px;font-size:15px;font-weight:bold;color:#101828">Make your first post in 3 easy steps:</p>
  <table role="presentation" cellpadding="0" cellspacing="0">
    ${step(1, "Pick a template", "Festival wishes, shop offers, invites and WhatsApp status, in Hindi and English.")}
    ${step(2, "Add your logo and number", "Set up your brand kit once and add it to any design in one click.")}
    ${step(3, "Download and share", "Get a sharp image or video and post it on WhatsApp, Instagram or Facebook.")}
  </table>
  <div style="margin:10px 0 0">${emailButton("Start designing", `${site}/templates`)}</div>
  <p style="margin:22px 0 0;font-size:14px;line-height:1.6;color:#344054"><a href="${site}/dashboard/brand" style="color:#5B3BD6;font-weight:bold;text-decoration:none">Set up your brand kit</a> &nbsp;·&nbsp; <a href="${site}/help" style="color:#5B3BD6;font-weight:bold;text-decoration:none">Help &amp; FAQ</a></p>
  <p style="margin:22px 0 0;font-size:14px;line-height:1.6;color:#667085">Designing, editing and saving are always free. Credits are used only when you download or remove a photo's background.</p>
  <p style="margin:18px 0 0;font-size:15px;line-height:1.6">Need help? Just reply to this email or write to <a href="mailto:${escapeHtml(support)}" style="color:#5B3BD6">${escapeHtml(support)}</a>.</p>
  <p style="margin:18px 0 0;font-size:15px;line-height:1.6">Happy designing,<br><b style="color:#101828">Team Kalavix</b></p>`,
    });

    await sendMail({
      to: email,
      subject: credits > 0 ? `Welcome to Kalavix, ${first}! Your ${credits} free credits are ready` : `Welcome to Kalavix, ${first}!`,
      text: `Welcome to Kalavix, ${first}!\n\nYour account is ready.${credits > 0 ? ` You have ${credits} free credits to download your first designs.` : ""}\n\nMake your first post in 3 easy steps:\n1. Pick a template: festival wishes, shop offers, invites and WhatsApp status, in Hindi and English.\n2. Add your logo and number: set up your brand kit once and add it to any design in one click.\n3. Download and share on WhatsApp, Instagram or Facebook.\n\nStart designing: ${site}/templates\nBrand kit: ${site}/dashboard/brand\nHelp & FAQ: ${site}/help\n\nDesigning, editing and saving are always free. Credits are used only when you download or remove a photo's background.\n\nNeed help? Reply to this email or write to ${support}.\n\nHappy designing,\nTeam Kalavix`,
      html,
    });
  } catch (e) {
    console.error("[mail] welcome email failed:", (e as Error).message);
  }
}
