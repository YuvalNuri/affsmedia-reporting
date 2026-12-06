import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/dal";
import { toBrandView } from "@/lib/views";
import { hiddenSectionsFor } from "@/lib/hides/store";
import { BrandReport } from "@/components/BrandReport";
import { TopBar } from "@/components/ui";

/** Admin-only: exactly what the brand sees (same BrandView, same component). */
export default async function BrandPreviewPage({ params }: PageProps<"/admin/brands/[id]/preview">) {
  await requireAdminPage();
  const { id } = await params;
  const v = toBrandView(id, await hiddenSectionsFor(id));
  if (!v) notFound();
  return (
    <>
      <div className="bg-ink px-6 py-2 text-center text-sm text-white">
        Preview: this is exactly what {v.brand.name} sees when they sign in.
      </div>
      <TopBar
        title={`${v.brand.name}: Meta Ads report`}
        subtitle={`${v.brand.vertical} · ${v.brand.market}`}
        back={{ href: `/admin/brands/${id}`, label: "Back to internal view" }}
      />
      <BrandReport v={v} />
    </>
  );
}
