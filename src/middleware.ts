import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

const PROTECTED = ["/dashboard", "/editor", "/create", "/admin"];

/** The address the visitor used. Behind the VPS proxy, req.nextUrl points at the container instead. */
function publicUrl(req: NextRequest, path: string) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? req.nextUrl.protocol.replace(":", "");
  return new URL(path, `${proto}://${host}`);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // CSRF defence for state-changing API calls: require same-origin requests
  // (Razorpay webhooks are server-to-server and verified by HMAC instead).
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method) && pathname !== "/api/payments/webhook") {
    // Compare hosts, not full origins: behind a reverse proxy the app sees
    // http://<container>:3000 while the browser is on https://kalavix.in.
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
    let originHost: string | null = null;
    try { originHost = origin ? new URL(origin).host : null; } catch { originHost = "invalid"; }
    if (originHost && originHost !== host) {
      return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
    }
  }

  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.redirect(publicUrl(req, `/login?next=${encodeURIComponent(pathname + req.nextUrl.search)}`));
    }
    if (pathname.startsWith("/admin") && session.role !== "ADMIN" && session.role !== "EDITOR") {
      return NextResponse.redirect(publicUrl(req, "/dashboard"));
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/editor/:path*", "/create", "/admin/:path*", "/api/:path*"] };
