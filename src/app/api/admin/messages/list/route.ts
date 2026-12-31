import { z } from "zod";
import { apiAdmin, handler, ok, parseBody } from "@/lib/http";
import { listQuery } from "@/lib/admin-list";
import { listMail } from "@/lib/mailbox";

/** One page of the support mailbox, newest first. Full admins only. */
export const POST = handler(async (req: Request) => {
  await apiAdmin();
  const b = await parseBody(req, listQuery.extend({ folder: z.enum(["inbox", "sent"]), show: z.enum(["all", "unread", "open"]).default("all") }));
  return ok(await listMail(b));
});
