import { createServer } from "node:http";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

/**
 * POST /remove  a photo in, the same photo without background out (WebP).
 * Only the Kalavix app can reach it (own Docker network, no public port). One picture at a time; a few may wait.
 */
const PORT = Number(process.env.PORT || 8080);
const MAX_BYTES = 12 * 1024 * 1024;
const MAX_WAITING = Number(process.env.MAX_WAITING || 4);
const JOB_MS = Number(process.env.JOB_MS || 45_000); // also covers loading the model
const IDLE_MS = Number(process.env.IDLE_MS || 5 * 60_000); // then the model leaves the memory

let worker = null; // { proc, ready }
let job = null; // the picture being cut out
let idle;
let lastId = 0;
const waiting = [];

function startWorker() {
  const proc = fork(fileURLToPath(new URL("./cut.mjs", import.meta.url)), { serialization: "advanced" });
  const w = { proc, ready: false };
  proc.on("message", (m) => {
    if (m.ready) {
      w.ready = true;
      if (job) send();
    } else if (job && m.id === job.id) finish(m);
  });
  proc.on("error", (e) => console.error("worker:", e.message));
  proc.on("exit", (code, signal) => {
    if (worker !== w) return;
    worker = null;
    if (job) {
      console.error("worker stopped", code, signal);
      finish({ error: "stopped" });
    }
  });
  return w;
}

const send = () => worker.proc.send({ id: job.id, input: job.input });

function next() {
  clearTimeout(idle);
  if (job) return;
  job = waiting.shift() ?? null;
  if (!job) {
    idle = setTimeout(stopWorker, IDLE_MS);
    idle.unref();
    return;
  }
  job.timer = setTimeout(() => {
    stopWorker();
    finish({ error: "timeout" });
  }, JOB_MS);
  job.start = Date.now();
  worker ??= startWorker();
  if (worker.ready) send();
}

function stopWorker() {
  const w = worker;
  worker = null;
  w?.proc.kill("SIGKILL");
}

function finish(result) {
  const j = job;
  job = null;
  clearTimeout(j.timer);
  j.done(result, Date.now() - j.start);
  next();
}

const reply = (res, status, error) => {
  if (res.headersSent || res.destroyed) return;
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify({ error }));
};

async function readBody(req) {
  const parts = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BYTES) return null;
    parts.push(c);
  }
  return Buffer.concat(parts);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true, loaded: !!worker?.ready, waiting: waiting.length + (job ? 1 : 0) }));
    if (req.method !== "POST" || req.url !== "/remove") return reply(res, 404, "not found");
    if (waiting.length >= MAX_WAITING) return reply(res, 503, "busy");
    const input = await readBody(req);
    if (!input) return reply(res, 413, "too big");
    if (!input.length) return reply(res, 422, "no picture");
    if (waiting.length >= MAX_WAITING) return reply(res, 503, "busy");
    const mine = {
      id: ++lastId,
      input,
      done: (r, ms) => {
        if (r.data) {
          console.log(`cut ${r.width}x${r.height} in ${ms} ms`);
          if (!res.destroyed) res.writeHead(200, { "Content-Type": "image/webp", "X-Width": r.width, "X-Height": r.height }).end(r.data);
        } else if (r.empty) reply(res, 422, "nothing found");
        else {
          console.error("failed:", r.error);
          if (r.error === "timeout" || r.error === "stopped") reply(res, 504, r.error);
          else reply(res, 422, "unreadable");
        }
      },
    };
    // the customer left while waiting: don't work for nothing
    res.on("close", () => {
      const i = waiting.indexOf(mine);
      if (i >= 0) waiting.splice(i, 1);
    });
    waiting.push(mine);
    next();
  } catch (e) {
    console.error(e);
    reply(res, 500, "failed");
  }
});
server.requestTimeout = 30_000;
server.listen(PORT, () => console.log(`remover ready on ${PORT}`));

for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { stopWorker(); process.exit(0); });
