import { PrismaClient } from "@prisma/client";

/**
 * SQLite allows one writer at a time. Three things keep busy moments from turning into errors:
 * - WAL mode (set once at start-up, stored in the database file): reads never block writes.
 * - `socket_timeout`: a query waits up to 15 s for the write lock instead of failing after 5 s.
 * - Interactive transactions run one after another in this process, so two of them never hold
 *   read locks while both wait to write (that deadlock is what timed out the Credits page).
 */
function sqliteUrl(url: string | undefined) {
  if (!url?.startsWith("file:") || /[?&]socket_timeout=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}socket_timeout=15`;
}

function createClient() {
  const client = new PrismaClient({
    datasourceUrl: sqliteUrl(process.env.DATABASE_URL),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    transactionOptions: { maxWait: 15_000, timeout: 15_000 },
  });

  // journal_mode returns a row, so it needs $queryRaw; a failure here only means WAL stays off
  client.$queryRawUnsafe("PRAGMA journal_mode = WAL;").catch((e) => console.error("Could not switch the database to WAL mode", e));

  const runTx = client.$transaction.bind(client) as (...args: unknown[]) => Promise<unknown>;
  let queue: Promise<unknown> = Promise.resolve();
  client.$transaction = ((...args: unknown[]) => {
    if (typeof args[0] !== "function") return runTx(...args); // batch form is a single statement group already
    const run = queue.then(() => runTx(...args));
    queue = run.catch(() => undefined);
    return run;
  }) as typeof client.$transaction;

  return client;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
