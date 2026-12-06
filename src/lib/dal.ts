import "server-only";
/**
 * Data access layer: every page and API route asks here who the user is.
 * The brand id always comes from the signed session, never from the URL,
 * a query string or a request body.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession, type Session } from "./auth/token";
import { findBrand } from "./data";
import { passwordUnchanged } from "./auth/accounts";

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const s = await verifySession(token);
  if (!s) return null;
  if (s.role === "brand" && !findBrand(s.brandId)) return null; // brand removed since login
  if (!passwordUnchanged(s)) return null; // password changed since login: logged out
  return s;
}

/** For pages: anyone who isn't the admin is sent to the login page. */
export async function requireAdminPage(): Promise<void> {
  const s = await getSession();
  if (s?.role !== "admin") redirect("/login");
}

/** For pages: returns the logged-in brand's id, or sends to the login page. */
export async function requireBrandPage(): Promise<string> {
  const s = await getSession();
  if (s?.role === "admin") redirect("/admin");
  if (s?.role !== "brand") redirect("/login");
  return s.brandId;
}

const json = (status: number, error: string) => Response.json({ error }, { status });

/** For API routes: a Response to return on failure, or null when allowed. */
export async function apiRequireAdmin(): Promise<Response | null> {
  const s = await getSession();
  if (!s) return json(401, "Not logged in");
  if (s.role !== "admin") return json(403, "Forbidden");
  return null;
}

export async function apiRequireBrand(): Promise<{ brandId: string } | Response> {
  const s = await getSession();
  if (!s) return json(401, "Not logged in");
  if (s.role !== "brand") return json(403, "Forbidden");
  return { brandId: s.brandId };
}
