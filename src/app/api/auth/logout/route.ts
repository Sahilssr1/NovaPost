import { cookies } from "next/headers";
import { clearSessionHeaders, onAdminHost } from "@/lib/auth";
import { handler, ok } from "@/lib/http";
import { revokeSession } from "@/lib/revoked";
import { sessionCookieName } from "@/lib/session";

export const POST = handler(async () => {
  const admin = await onAdminHost();
  // logging out in the browser must work even when the server can't write it down
  await revokeSession((await cookies()).get(sessionCookieName(admin))?.value).catch((e) => console.error("[logout]", (e as Error).message));
  const res = ok({ ok: true });
  for (const c of clearSessionHeaders(admin)) res.headers.append("Set-Cookie", c);
  return res;
});
