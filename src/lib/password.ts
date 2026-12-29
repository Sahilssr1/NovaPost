import "server-only";
import { Worker } from "node:worker_threads";
import bcrypt from "bcryptjs";
import { HttpError } from "./http-error";

/**
 * Password hashing in its own thread. Checking one password takes about a quarter of a second of pure calculation; in the
 * main thread, a few dozen logins at the same moment made the whole site wait. One thread works through them one by one,
 * and when too many are waiting, new ones are told to try again.
 */
const ROUNDS = 12;
const MAX_WAITING = 60;

type Job = { id: number; pw: string; hash?: string };
type Waiting = { job: Job; resolve: (v: string | boolean) => void; reject: (e: Error) => void };
type Pool = { worker: Worker | null; broken: number; next: number; waiting: Map<number, Waiting> };
const g = globalThis as unknown as { __kxPasswords?: Pool };
const pool = (g.__kxPasswords ??= { worker: null, broken: 0, next: 1, waiting: new Map() });

// plain JavaScript as text, so it needs no file of its own in the build; `bcryptjs` stays in node_modules (next.config)
const CODE = `
const { parentPort } = require("node:worker_threads");
const bcrypt = require("bcryptjs");
parentPort.on("message", ({ id, pw, hash }) => {
  try { parentPort.postMessage({ id, value: hash === undefined ? bcrypt.hashSync(pw, ${ROUNDS}) : bcrypt.compareSync(pw, hash) }); }
  catch (e) { parentPort.postMessage({ id, error: String(e && e.message) }); }
});`;

const inMainThread = ({ pw, hash }: Job): Promise<string | boolean> => (hash === undefined ? bcrypt.hash(pw, ROUNDS) : bcrypt.compare(pw, hash));

/** The thread stopped: finish what was waiting in the main thread, so nobody's login fails because of it. */
function onStop(worker: Worker, why: unknown) {
  if (pool.worker !== worker) return;
  pool.worker = null;
  pool.broken++;
  console.error("[password] thread stopped:", why);
  const left = [...pool.waiting.values()];
  pool.waiting.clear();
  void (async () => {
    for (const w of left) await inMainThread(w.job).then(w.resolve, w.reject);
  })();
}

function thread(): Worker | null {
  if (pool.worker) return pool.worker;
  if (pool.broken >= 5) return null; // it can't run here
  try {
    const worker = new Worker(CODE, { eval: true });
    worker.unref();
    worker.on("message", (m: { id: number; value?: string | boolean; error?: string }) => {
      const w = pool.waiting.get(m.id);
      pool.waiting.delete(m.id);
      if (m.error !== undefined) w?.reject(new Error(m.error));
      else w?.resolve(m.value!);
    });
    worker.on("error", (e) => onStop(worker, e.message));
    worker.on("exit", (code) => onStop(worker, `exit ${code}`));
    pool.worker = worker;
  } catch (e) {
    pool.broken++;
    console.error("[password] no thread:", (e as Error).message);
  }
  return pool.worker;
}

function run(pw: string, hash?: string): Promise<string | boolean> {
  if (pool.waiting.size >= MAX_WAITING) return Promise.reject(new HttpError(503, "Too many people are logging in right now. Please try again in a few seconds.", "BUSY"));
  const job: Job = { id: pool.next++, pw, hash };
  const worker = thread();
  if (!worker) return inMainThread(job);
  return new Promise((resolve, reject) => {
    pool.waiting.set(job.id, { job, resolve, reject });
    worker.postMessage(job);
  });
}

export const hashPassword = (pw: string) => run(pw) as Promise<string>;
export const verifyPassword = (pw: string, hash: string) => run(pw, hash) as Promise<boolean>;

/** The hash of a random password nobody has: checked when an email has no account, so both answers take equally long. */
export const NOBODY_HASH = "$2a$12$C07rbl7QbWb0UvRyD9jdj.HTtp2yGfYeAPlHsmGrx1vpkd5ywmW8a";
