import { sendPlanReminders } from "./lib/reminders";

const run = () =>
  sendPlanReminders()
    .then((r) => r.sent && console.info(`[jobs] plan reminders sent: ${r.sent}`))
    .catch((e) => console.error("[jobs] plan reminders failed:", (e as Error).message));

if (process.env.NODE_ENV === "production" && process.env.DISABLE_JOBS !== "1") {
  setTimeout(run, 2 * 60 * 1000); // shortly after start
  setInterval(run, 60 * 60 * 1000).unref?.();
}
