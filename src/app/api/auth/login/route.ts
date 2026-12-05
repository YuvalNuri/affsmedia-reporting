import { NextResponse, type NextRequest } from "next/server";
import { checkLogin } from "@/lib/auth/accounts";
import { clearFailures, isLocked, recordFailure } from "@/lib/auth/rate-limit";
import { SESSION_COOKIE, SESSION_HOURS, signSession } from "@/lib/auth/token";
import { sameOrigin } from "@/lib/auth/origin";

/**
 * POST /api/auth/login
 * Works as a plain HTML form (redirects) or as JSON (for tests and scripts).
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });

  const isJson = req.headers.get("content-type")?.includes("application/json");
  let username = "";
  let password = "";
  try {
    if (isJson) {
      const body = await req.json();
      username = String(body?.username ?? "");
      password = String(body?.password ?? "");
    } else {
      const form = await req.formData();
      username = String(form.get("username") ?? "");
      password = String(form.get("password") ?? "");
    }
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limitKey = `${ip}|${username.trim().toLowerCase()}`;
  const fail = (status: number, code: string) =>
    isJson
      ? NextResponse.json({ error: code === "locked" ? "Too many attempts, try again later" : "Wrong username or password" }, { status })
      : NextResponse.redirect(new URL(`/login?error=${code}`, req.url), 303);

  if (isLocked(limitKey)) return fail(429, "locked");
  const session = checkLogin(username, password);
  if (!session) {
    recordFailure(limitKey);
    return fail(401, "invalid");
  }
  clearFailures(limitKey);

  const home = session.role === "admin" ? "/admin" : "/brand";
  const res = isJson ? NextResponse.json({ ok: true, role: session.role, home }) : NextResponse.redirect(new URL(home, req.url), 303);
  res.cookies.set(SESSION_COOKIE, await signSession(session), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return res;
}
