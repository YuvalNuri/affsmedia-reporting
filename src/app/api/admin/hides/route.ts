import { NextResponse, type NextRequest } from "next/server";
import { apiRequireAdmin } from "@/lib/dal";
import { sameOrigin } from "@/lib/auth/origin";
import { createHide, hideLog } from "@/lib/hides/store";
import { readBody, reply } from "./shared";

/** GET /api/admin/hides?brandId=…: the hide log (admin only). */
export async function GET(req: NextRequest) {
  const denied = await apiRequireAdmin();
  if (denied) return denied;
  const brandId = req.nextUrl.searchParams.get("brandId") ?? undefined;
  return NextResponse.json({ hides: await hideLog(brandId) });
}

/**
 * POST /api/admin/hides: hide one section from one brand for 7 days.
 * Fields: brandId, section, reason (required), hiddenBy (required).
 * Works as an HTML form (redirects back to the brand page) or as JSON.
 */
export async function POST(req: NextRequest) {
  const denied = await apiRequireAdmin();
  if (denied) return denied;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  return reply(req, body.data, body.isJson, await createHide(body.data), "hidden", 201);
}
