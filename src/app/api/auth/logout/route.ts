import { clearSessionHeaders, onAdminHost } from "@/lib/auth";
import { handler, ok } from "@/lib/http";

export const POST = handler(async () => {
  const res = ok({ ok: true });
  for (const c of clearSessionHeaders(await onAdminHost())) res.headers.append("Set-Cookie", c);
  return res;
});
