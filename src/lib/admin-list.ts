import "server-only";
import { z } from "zod";

/** What every searchable admin list sends (as POST, so emails never end up in a web address). */
export const listQuery = z.object({
  q: z.string().trim().max(80).default(""),
  page: z.number().int().min(1).max(100_000).default(1),
  size: z.number().int().min(5).max(100).default(25),
});

/** Counts first, so asking for a page that no longer exists gives the last one. */
export async function listPage<T>({ page, size }: { page: number; size: number }, count: () => Promise<number>, find: (range: { skip: number; take: number }) => Promise<T[]>) {
  const total = await count();
  const at = Math.min(page, Math.max(1, Math.ceil(total / size)));
  return { total, page: at, items: await find({ skip: (at - 1) * size, take: size }) };
}
