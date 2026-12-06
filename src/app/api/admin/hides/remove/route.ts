import { NextResponse, type NextRequest } from "next/server";
import { apiRequireAdmin } from "@/lib/dal";
import { sameOrigin } from "@/lib/auth/origin";
import { removeHide } from "@/lib/hides/store";
import { readBody, reply } from "../shared";

/**
 * POST /api/admin/hides/remove: end a hide early.
 * Fields: id, removedBy (required). The entry stays in the log, marked removed.
 */
export async function POST(req: NextRequest) {
  const denied = await apiRequireAdmin();
  if (denied) return denied;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  return reply(req, body.data, body.isJson, await removeHide(body.data.id, body.data.removedBy), "removed");
}
