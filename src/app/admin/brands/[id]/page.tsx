import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/dal";
import { toAdminBrandDetail } from "@/lib/views";
import { AttentionList } from "@/components/AttentionList";
import { CpaChart } from "@/components/CpaChart";
import { CampaignTable } from "@/components/CampaignTable";
import { CorrectionsPanel } from "@/components/CorrectionsPanel";
import { HidePanel } from "@/components/HidePanel";
import { AdminWeeklyTable } from "@/components/AdminWeeklyTable";
import { hideLog } from "@/lib/hides/store";
import { SECTION_KEYS } from "@/lib/hides/rules";
import { AsOf, LevelPill, Panel, Stat, TopBar } from "@/components/ui";
import { money, money0, pct, shortDate } from "@/lib/format";

export default async function AdminBrandPage({ params, searchParams }: PageProps<"/admin/brands/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  const d = toAdminBrandDetail(id);
  if (!d) notFound();
  const sp = await searchParams;
  const hide = sp.hide;
  const log = await hideLog(d.brand.id);
  const { brand, status: s } = d;
  const full = [...d.weeks].reverse().filter((w) => !w.flags.includes("partial-week"));

  return (
    <>
      <TopBar title={brand.name} subtitle={<AsOf {...d.asOf} />} back={{ href: "/admin", label: "All brands" }} />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-6 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <LevelPill level={s.level} />
          <span className="text-sm text-muted">
            {brand.vertical} · {brand.market} · live since {shortDate(brand.liveSince)} · AM {brand.accountManager} · {brand.brandContact} ·{" "}
            {brand.paymentTerms} · fee {pct(brand.managementFeeRate)}
          </span>
          <Link
            href={`/admin/brands/${brand.id}/preview`}
            className="ml-auto rounded-md border border-brand/30 bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand hover:border-brand"
          >
            See what the brand sees →
          </Link>
        </div>

        {brand.internalNotes && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm">
            <span className="font-semibold">Internal note (never shown to the brand):</span> {brand.internalNotes}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-4">
          <Stat
            label={`CPA new customer, W${s.lastFullWeek?.week}`}
            value={money(s.cpaNewLastFullWeek)}
            note={`target ${money0(brand.targetCpaNewCustomer)} · 4-week ${money(s.cpaNewLast4Weeks)}`}
            tone={s.cpaStatus === "bad" ? "bad" : s.cpaStatus === "watch" ? "warn" : "good"}
          />
          <Stat
            label="Balance"
            value={money(s.balance)}
            note={s.runwayDays === null ? "spending on credit" : `~${s.runwayDays} days at ${money0(s.dailyBurn)}/day`}
            tone={s.balance < 0 ? "bad" : s.runwayDays !== null && s.runwayDays < 7 ? "warn" : undefined}
          />
          <Stat label="Total spend since launch" value={money0(d.totals.spend)} note={`fees ${money0(d.totals.managementFee)}`} />
          <Stat
            label="Our profit since launch"
            value={money0(d.totals.ourProfit)}
            note={`costs ${money0(d.totals.ourCosts)} · ${pct(d.totals.ourProfit / d.totals.managementFee)} of fees`}
          />
        </div>

        <Panel title="Needs attention">
          <AttentionList items={d.attention} notes={{ [brand.id]: brand.internalNotes }} showBrand={false} />
        </Panel>

        <HidePanel
          brandId={brand.id}
          brandName={brand.name}
          log={log}
          message={typeof hide === "string" ? hide : undefined}
          now={new Date()}
          offer={d.campaigns ? undefined : SECTION_KEYS.filter((k) => k !== "campaigns")}
        />

        <Panel title="CPA per new customer, by full week" right="dashed line = target">
          <CpaChart
            target={brand.targetCpaNewCustomer}
            points={full.map((w) => ({
              week: w.week,
              label: `${shortDate(w.startDate)} – ${shortDate(w.endDate)}`,
              cpaNew: w.ratios.cpaNew,
            }))}
          />
        </Panel>

        <Panel title="Weekly report (internal)" right="newest first · ratios calculated from totals">
          <AdminWeeklyTable weeks={d.weeks} target={brand.targetCpaNewCustomer} full={sp.columns === "all"} href={`/admin/brands/${brand.id}`} />
          <p className="mt-3 text-xs text-muted">
            n/t = not tracked. Week {d.weeks[0]?.week} is week to date ({d.weeks[0]?.daysWithData} of 7 days); its costs look like a full
            week, so its profit is not comparable yet.
          </p>
        </Panel>

        {d.campaigns ? (
          <Panel title="Campaigns, last 28 days">
            <CampaignTable
              target={brand.targetCpaNewCustomer}
              rows={d.campaigns.map((c) => ({
                campaign: c.campaign,
                spend: c.totals.spend,
                share: c.spendShare,
                newCustomers: c.totals.newCustomers,
                cpaNew: c.ratios.cpaNew,
                ctr: c.ratios.ctr,
              }))}
            />
          </Panel>
        ) : (
          <Panel title="Campaigns">
            <p className="text-sm text-muted">No daily campaign data for this brand yet.</p>
          </Panel>
        )}

        <CorrectionsPanel groups={d.corrections} cellCount={d.correctionCount} />
      </main>
    </>
  );
}
