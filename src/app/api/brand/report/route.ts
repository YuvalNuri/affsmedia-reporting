import { apiRequireBrand } from "@/lib/dal";
import { toBrandView } from "@/lib/views";
import { hiddenSectionsFor } from "@/lib/hides/store";

/**
 * GET /api/brand/report: the logged-in brand's own report.
 * There is deliberately no brand parameter: the brand comes from the session,
 * and any ?brand=, path segment or body is ignored.
 */
export async function GET() {
  const auth = await apiRequireBrand();
  if (auth instanceof Response) return auth;
  const view = toBrandView(auth.brandId, await hiddenSectionsFor(auth.brandId));
  if (!view) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(view);
}
