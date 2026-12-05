import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/dal";
import { toAdminBrandDetail } from "@/lib/views";
import { AttentionList } from "@/components/AttentionList";
import { CpaChart } from "@/components/CpaChart";
import { CampaignTable } from "@/components/CampaignTable";
import { AsOf, LevelPill, Panel, Stat, Tag, TopBar } from "@/components/ui";
import { money, money0, num, pct, shortDate } from "@/lib/format";
import type { WeekFlag } from "@/lib/model";

const FLAG_LABEL: Record<WeekFlag, { text: string; tone: "warn" | "info" | "neutral" }> = {
  "partial-week": { text: "week to date", tone: "info" },
  "tracking-gap": { text: "not tracked", tone: "warn" },
  restated: { text: "restated", tone: "info" },
  "fee-underbilled": { text: "fee under-billed", tone: "warn" },
  "no-daily-data": { text: "no daily data", tone: "neutral" },
};

export default async function AdminBrandPage({ params }: PageProps<"/admin/brands/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  const d = toAdminBrandDetail(id);
  if (!d) notFound();
  const { brand, status: s } = d;
  const full = [...d.weeks].reverse().filter((w) => !w.flags.includes("partial-week"));

  return (
    <>
      <TopBar
        title={brand.name}
        subtitle={<AsOf {...d.asOf} />}
        back={{ href: "/admin", label: "All brands" }}
      />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-6 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <LevelPill level={s.level} />
          <span className="text-sm text-muted">
            {brand.vertical} · {brand.market} · live since {shortDate(brand.liveSince)} · AM {brand.accountManager} ·{" "}
            {brand.brandContact} · {brand.paymentTerms} · fee {pct(brand.managementFeeRate)}
          </span>
          <Link
            href={`/admin/brands/${brand.id}/preview`}
            className="ml-auto rounded-md border border-line bg-surface px-3 py-1.5 text-sm hover:border-series"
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

        <Panel title="CPA per new customer, by full week" right="dashed line = target">
          <CpaChart
            target={brand.targetCpaNewCustomer}
            points={full.map((w) => ({ week: w.week, label: `${shortDate(w.startDate)} – ${shortDate(w.endDate)}`, cpaNew: w.ratios.cpaNew }))}
          />
        </Panel>

        <Panel title="Weekly report (internal)" right="newest first · ratios calculated from totals">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-3 text-left">Week</th>
                  <th className="px-2">Top-up</th>
                  <th className="px-2">Spend</th>
                  <th className="px-2">Fee</th>
                  <th className="px-2">Balance</th>
                  <th className="px-2">CTR</th>
                  <th className="px-2">Orders</th>
                  <th className="px-2">New cust.</th>
                  <th className="px-2">Revenue</th>
                  <th className="px-2">CPA new</th>
                  <th className="px-2">Our costs</th>
                  <th className="px-2">Our profit</th>
                  <th className="pl-3 text-left">Flags / comment</th>
                </tr>
              </thead>
              <tbody>
                {d.weeks.map((w) => (
                  <tr key={`${w.year}-${w.week}`} className="border-b border-line/60 align-top">
                    <td className="py-2 pr-3 text-left whitespace-nowrap">
                      <div className="font-medium">W{w.week}</div>
                      <div className="text-xs text-muted">
                        {shortDate(w.startDate)} – {shortDate(w.endDate)}
                      </div>
                    </td>
                    <td className="px-2">{w.topUp ? money0(w.topUp) : ""}</td>
                    <td className="px-2">{money(w.spend)}</td>
                    <td className="px-2">
                      {money(w.managementFee)}
                      {w.flags.includes("fee-underbilled") && <div className="text-xs text-warning-text">sheet {money(w.feeInSheet)}</div>}
                    </td>
                    <td className={`px-2 ${w.balance < 0 ? "text-critical-text font-medium" : ""}`}>{money(w.balance)}</td>
                    <td className="px-2">{pct(w.ratios.ctr, 2)}</td>
                    <td className="px-2">{w.orders === null ? <Tag tone="warn">n/t</Tag> : num(w.orders)}</td>
                    <td className="px-2">{w.newCustomers === null ? <Tag tone="warn">n/t</Tag> : num(w.newCustomers)}</td>
                    <td className="px-2">{w.revenue === null ? <Tag tone="warn">n/t</Tag> : money0(w.revenue)}</td>
                    <td
                      className={`px-2 font-medium ${w.ratios.cpaNew !== null && w.ratios.cpaNew > brand.targetCpaNewCustomer ? "text-critical-text" : ""}`}
                    >
                      {money(w.ratios.cpaNew)}
                    </td>
                    <td className="px-2">{money0(w.ourCosts)}</td>
                    <td className={`px-2 ${w.ourProfit !== null && w.ourProfit < 0 ? "text-critical-text" : ""}`}>{money0(w.ourProfit)}</td>
                    <td className="max-w-xs pl-3 text-left">
                      <div className="flex flex-wrap gap-1">
                        {w.flags.map((f) => (
                          <Tag key={f} tone={FLAG_LABEL[f].tone}>
                            {FLAG_LABEL[f].text}
                          </Tag>
                        ))}
                      </div>
                      {w.internalComment && <div className="mt-1 text-xs text-muted">“{w.internalComment}”</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">
            n/t = not tracked. Week {d.weeks[0]?.week} is week to date ({d.weeks[0]?.daysWithData} of 7 days); its costs look like a full week, so
            its profit is not comparable yet.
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

        <Panel title="Data corrections" right={`${d.corrections.length} changes logged`}>
          {d.corrections.length === 0 ? (
            <p className="text-sm text-muted">No corrections.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-3">Issue</th>
                    <th className="pr-3">Where</th>
                    <th className="pr-3">Field</th>
                    <th className="pr-3">Before → after</th>
                    <th>Why</th>
                  </tr>
                </thead>
                <tbody>
                  {d.corrections.map((c, i) => (
                    <tr key={i} className="border-b border-line/60 align-top">
                      <td className="py-2 pr-3 font-medium">{c.issue}</td>
                      <td className="pr-3 whitespace-nowrap text-muted">{c.where}</td>
                      <td className="pr-3">{c.field}</td>
                      <td className="pr-3 font-mono text-xs">
                        {JSON.stringify(c.before)} → {JSON.stringify(c.after)}
                      </td>
                      <td className="text-muted">{c.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </main>
    </>
  );
}
