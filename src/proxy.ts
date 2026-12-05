import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/token";

/**
 * First gate, before any page or API runs: wrong role → redirect or 401/403.
 * Every page and API route checks the session again itself (see lib/dal.ts),
 * so this is a second layer, not the only one.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isApi = pathname.startsWith("/api/");
  const needs = pathname.startsWith("/admin") || pathname.startsWith("/api/admin") ? "admin" : "brand";

  if (!session) {
    return isApi
      ? NextResponse.json({ error: "Not logged in" }, { status: 401 })
      : NextResponse.redirect(new URL("/login", req.url));
  }
  if (session.role !== needs) {
    if (isApi) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.redirect(new URL(session.role === "admin" ? "/admin" : "/brand", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/brand", "/brand/:path*", "/api/admin/:path*", "/api/brand/:path*"],
};
