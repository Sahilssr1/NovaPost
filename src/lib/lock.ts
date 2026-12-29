/**
 * One at a time, per key (this app runs as one process). Use it around "check a limit, then save": without it, requests
 * sent at the same moment all pass the check before the first one is saved.
 */
const g = globalThis as unknown as { __kxLocks?: Map<string, Promise<unknown>>; __kxSlots?: Map<string, number> };
const chains = (g.__kxLocks ??= new Map());
const slots = (g.__kxSlots ??= new Map());

export async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (chains.get(key) ?? Promise.resolve()).then(fn);
  const settled = run.then(() => undefined, () => undefined);
  chains.set(key, settled);
  try {
    return await run;
  } finally {
    if (chains.get(key) === settled) chains.delete(key);
  }
}

/** Runs `fn` unless `max` with the same key are already running; then `full` makes the error. */
export async function withSlot<T>(key: string, max: number, full: () => Error, fn: () => Promise<T>): Promise<T> {
  const n = slots.get(key) ?? 0;
  if (n >= max) throw full();
  slots.set(key, n + 1);
  try {
    return await fn();
  } finally {
    const left = (slots.get(key) ?? 1) - 1;
    if (left > 0) slots.set(key, left);
    else slots.delete(key);
  }
}
