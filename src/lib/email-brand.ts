import "server-only";
import { appUrl } from "./site-url";
import { escapeHtml } from "./mail";

/**
 * The shared look of Kalavix emails: logo, branding banner (real photos), the message, footer.
 * Pictures come from /email-assets/* as PNG (email apps can't show SVG).
 */
export function brandedEmail({ body, to, preheader }: { body: string; to: string; preheader?: string }) {
  const site = appUrl();
  return `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Helvetica,Arial,sans-serif;color:#344054">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 0 18px 4px"><a href="${site}" style="text-decoration:none"><img src="${site}/email-assets/logo" width="180" height="48" alt="Kalavix" style="display:block;border:0"></a></td></tr>
<tr><td><a href="${site}/templates" style="text-decoration:none"><img src="${site}/email-assets/banner" width="600" height="220" alt="Kalavix: design posts that bring customers" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:12px"></a></td></tr>
<tr><td style="padding:26px 24px 0">${body}</td></tr>
<tr><td style="padding:28px 24px 0"><div style="border-top:1px solid #EAECF0;padding-top:16px;font-size:12px;line-height:1.6;color:#98A2B3">Kalavix · Design posts, festival wishes &amp; business creatives<br>This message was sent to ${escapeHtml(to)}.</div></td></tr>
</table></td></tr></table></body></html>`;
}

/** A big rounded button that works in Gmail, Outlook and phone mail apps. */
export const emailButton = (label: string, url: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#7955E9"><a href="${url}" style="display:inline-block;padding:14px 30px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${escapeHtml(label)}</a></td></tr></table>`;
