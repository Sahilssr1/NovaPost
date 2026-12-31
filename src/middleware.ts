import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, SESSION_COOKIE, verifySession } from "@/lib/session";
import { ADMIN_HOST, isAdminHost } from "@/lib/admin-host";

const PROTECTED = ["/dashboard", "/editor", "/create", "/invoice", "/admin"];

/** The host the visitor typed. Behind the VPS proxy, req.nextUrl points at the container instead. */
const hostOf = (req: NextRequest) => req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
const protoOf = (req: NextRequest) => req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? req.nextUrl.protocol.replace(":", "");

function publicUrl(req: NextRequest, path: string) {
  return new URL(path, `${protoOf(req)}://${hostOf(req)}`);
}
const isAdminPath = (p: string) => p === "/admin" || p.startsWith("/admin/");
const noindex = (res: NextResponse) => {
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
};

/** Someone opened an invite link: its code is kept for 30 days, so it still counts when they sign up later. The last link wins. */
function keepInvite(req: NextRequest, res: NextResponse) {
  const code = req.nextUrl.searchParams.get("ref")?.trim().toUpperCase() ?? "";
  if (req.method !== "GET" || !/^[A-Z0-9]{5,20}$/.test(code) || req.nextUrl.pathname.startsWith("/api/") || req.cookies.has(SESSION_COOKIE)) return res;
  const via = req.nextUrl.searchParams.get("via") ?? "";
  res.cookies.set("kx_ref", `${code}|${/^[a-z]{2,12}$/.test(via) ? via : ""}|${Date.now()}`, { httpOnly: true, sameSite: "lax", secure: protoOf(req) === "https", path: "/", maxAge: 30 * 86_400 });
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = hostOf(req);

  // CSRF defence for state-changing API calls: require same-origin requests
  // (Razorpay webhooks are server-to-server and verified by HMAC instead).
  // Hosts, not full origins: behind the proxy the app sees http://<container>:3000.
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method) && pathname !== "/api/payments/webhook") {
    const origin = req.headers.get("origin");
    let originHost: string | null = null;
    try { originHost = origin ? new URL(origin).host : null; } catch { originHost = "invalid"; }
    // no Origin: browsers still say when a request was started by another website
    if ((originHost && originHost !== host) || (!originHost && req.headers.get("sec-fetch-site") === "cross-site")) {
      return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
    }
  }

  // The admin panel's API answers only on the admin address, where staff have a login of their own. A login on the main
  // site, even an admin's, can't be used for it.
  if (ADMIN_HOST && !isAdminHost(host) && pathname.startsWith("/api/admin/")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // ── Admin subdomain: admin.kalavix.in/templates shows /admin/templates ──
  if (isAdminHost(host)) {
    if (isAdminPath(pathname)) return NextResponse.redirect(publicUrl(req, (pathname.slice("/admin".length) || "/") + search));
    // The user dashboard lives on the main site; on the admin subdomain send staff to the admin Overview.
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return NextResponse.redirect(publicUrl(req, "/"));
    const passThrough = pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/uploads/") || pathname === "/login" || /\.[a-z0-9]+$/i.test(pathname);
    if (passThrough) return noindex(NextResponse.next());
    // the admin site has its own login cookie
    const session = await verifySession(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
    if (!session || (session.role !== "ADMIN" && session.role !== "EDITOR")) return NextResponse.redirect(publicUrl(req, `/login?next=${encodeURIComponent(pathname + search)}`));
    const url = req.nextUrl.clone();
    url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
    return noindex(NextResponse.rewrite(url));
  }

  // ── Main site: when an admin subdomain is set, /admin moves there ──
  if (ADMIN_HOST && isAdminPath(pathname)) {
    return NextResponse.redirect(`${protoOf(req)}://${ADMIN_HOST}${pathname.slice("/admin".length) || "/"}${search}`);
  }

  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      // a visitor who picks a template first sees it and its price; that page asks them to sign up
      const template = pathname === "/create" ? req.nextUrl.searchParams.get("template") : null;
      if (template && /^[\w-]{1,64}$/.test(template)) return NextResponse.redirect(publicUrl(req, `/templates/${template}`));
      return NextResponse.redirect(publicUrl(req, `/login?next=${encodeURIComponent(pathname + search)}`));
    }
    if (isAdminPath(pathname) && session.role !== "ADMIN" && session.role !== "EDITOR") {
      return NextResponse.redirect(publicUrl(req, "/dashboard"));
    }
  }
  return keepInvite(req, NextResponse.next());
}

// Every page (the admin subdomain needs to see all of them), but not Next's static files.
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
