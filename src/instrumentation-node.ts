import { purgeOldTrash } from "./lib/designs";
import { loadIconNames } from "./lib/icons";
import { prepareTemplateFonts } from "./lib/template-fonts";
import { sendPlanReminders } from "./lib/reminders";
import { forgetOldCodes } from "./lib/signup-code";
import { forgetOldRevoked } from "./lib/revoked";
import { sweep } from "./lib/referral/engine";

const run = () => {
  forgetOldRevoked().catch((e) => console.error("[jobs] clearing old log-outs failed:", (e as Error).message));
  forgetOldCodes().catch((e) => console.error("[jobs] clearing old codes failed:", (e as Error).message));
  sweep().catch((e) => console.error("[jobs] referral check failed:", (e as Error).message));
  purgeOldTrash()
    .then((n) => n && console.info(`[jobs] old designs removed from Trash: ${n}`))
    .catch((e) => console.error("[jobs] emptying Trash failed:", (e as Error).message));
  sendPlanReminders()
    .then((r) => r.sent && console.info(`[jobs] plan reminders sent: ${r.sent}`))
    .catch((e) => console.error("[jobs] plan reminders failed:", (e as Error).message));
};

if (process.env.NODE_ENV === "production" && process.env.DISABLE_JOBS !== "1") {
  setTimeout(run, 2 * 60 * 1000); // shortly after start
  setTimeout(() => void loadIconNames(), 20 * 1000); // names for the editor's element search (kept on disk for a month)
  setTimeout(() => {
    prepareTemplateFonts()
      .then((n) => n && console.info(`[jobs] fonts prepared for ${n} template pictures`))
      .catch((e) => console.error("[jobs] preparing template fonts failed:", (e as Error).message));
  }, 60 * 1000);
  setInterval(run, 60 * 60 * 1000).unref?.();
}
