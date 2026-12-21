/**
 * Runs once when the server starts. Starts the hourly background jobs (plan-ending reminder emails).
 * Kalavix runs as one server, so a simple timer is enough (no separate cron needed).
 * The jobs live in instrumentation-node.ts so they're only built for the Node.js server (they send email).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
