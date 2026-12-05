import { apiRequireAdmin } from "@/lib/dal";
import { toAdminOverview } from "@/lib/views";

export async function GET() {
  const denied = await apiRequireAdmin();
  if (denied) return denied;
  return Response.json(toAdminOverview());
}
