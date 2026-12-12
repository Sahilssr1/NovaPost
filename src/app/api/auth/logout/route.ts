import { endSession } from "@/lib/auth";
import { handler, ok } from "@/lib/http";

export const POST = handler(async () => {
  await endSession();
  return ok({ ok: true });
});
