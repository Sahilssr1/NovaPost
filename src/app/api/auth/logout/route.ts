import { clearSessionHeaders } from "@/lib/auth";
import { handler, ok } from "@/lib/http";

export const POST = handler(async () => {
  const res = ok({ ok: true });
  for (const c of clearSessionHeaders()) res.headers.append("Set-Cookie", c);
  return res;
});
