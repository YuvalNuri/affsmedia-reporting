import { notFound } from "next/navigation";
import { requireBrandPage } from "@/lib/dal";
import { toBrandView } from "@/lib/views";
import { hiddenSectionsFor } from "@/lib/hides/store";
import { BrandReport } from "@/components/BrandReport";
import { TopBar } from "@/components/ui";

/** The brand portal. No brand id in the URL: it comes from the signed session. */
export default async function BrandPage() {
  const brandId = await requireBrandPage();
  const v = toBrandView(brandId, await hiddenSectionsFor(brandId));
  if (!v) notFound();
  return (
    <>
      <TopBar title={`${v.brand.name}: Meta Ads report`} subtitle={`${v.brand.vertical} · ${v.brand.market}`} />
      <BrandReport v={v} />
    </>
  );
}
