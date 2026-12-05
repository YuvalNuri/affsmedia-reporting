import { apiRequireAdmin } from "@/lib/dal";
import { toAdminBrandDetail } from "@/lib/views";

export async function GET(_req: Request, ctx: RouteContext<"/api/admin/brands/[id]">) {
  const denied = await apiRequireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const detail = toAdminBrandDetail(id);
  if (!detail) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(detail);
}
