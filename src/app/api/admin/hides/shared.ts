import { NextResponse, type NextRequest } from "next/server";
import { findBrand } from "@/lib/data";
import { ERROR_TEXT, type HideError, type HideRecord } from "@/lib/hides/rules";

export async function readBody(req: NextRequest): Promise<{ data: Record<string, unknown>; isJson: boolean } | null> {
  const isJson = !!req.headers.get("content-type")?.includes("application/json");
  try {
    if (isJson) {
      const b = await req.json();
      return b && typeof b === "object" && !Array.isArray(b) ? { data: b, isJson } : null;
    }
    const form = await req.formData();
    const data: Record<string, unknown> = {};
    for (const [k, v] of form.entries()) if (typeof v === "string") data[k] = v;
    return { data, isJson };
  } catch {
    return null;
  }
}

const STATUS: Record<HideError | "no-storage", number> = {
  "unknown-brand": 404,
  "not-found": 404,
  "bad-section": 400,
  "missing-reason": 400,
  "missing-name": 400,
  "already-hidden": 409,
  "not-active": 409,
  "no-storage": 503,
};

/**
 * JSON callers get the record or an error. Form posts are sent back to the
 * brand's page with a short code (never free text) to show a message.
 */
export function reply(
  req: NextRequest,
  input: Record<string, unknown>,
  isJson: boolean,
  result: HideRecord | HideError | "no-storage",
  okCode: string,
  okStatus = 200,
) {
  const failed = typeof result === "string";
  if (isJson)
    return failed
      ? NextResponse.json({ error: ERROR_TEXT[result], code: result }, { status: STATUS[result] })
      : NextResponse.json({ hide: result }, { status: okStatus });

  // Only redirect to a brand page that exists (no redirecting to arbitrary paths).
  const brandId = failed ? input.brandId : result.brandId;
  const page = typeof brandId === "string" && findBrand(brandId) ? `/admin/brands/${brandId}` : "/admin";
  return NextResponse.redirect(new URL(`${page}?hide=${failed ? result : okCode}#visibility`, req.url), 303);
}
