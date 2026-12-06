/**
 * The brand's report. It receives a BrandView and nothing else, so it can
 * only show fields that toBrandView() chose to include.
 */
import type { BrandView } from "@/lib/view-types";
import { CpaChart } from "./CpaChart";
import { CampaignTable } from "./CampaignTable";
import { Panel, Stat, Tag } from "./ui";

const UNAVAILABLE = "This section is temporarily unavailable. Your account team can tell you more.";

function Unavailable({ title }: { title: string }) {
  return (
    <Panel title={title}>
      <p className="text-sm text-muted">{UNAVAILABLE}</p>
    </Panel>
  );
}
import { longDate, money, money0, monthName, num, pct, shortDate } from "@/lib/format";

export function BrandReport({ v }: { v: BrandView }) {
  const s = v.summary;
  const full = [...v.weeks].reverse().filter((w) => !w.partial);
  const showBalance = s.balance !== null && s.dailySpendPace !== null;
  const runwayDays = showBalance && s.balance! > 0 && s.dailySpendPace! > 0 ? Math.floor(s.balance! / s.dailySpendPace!) : null;
  const totals = v.totals;
  const restated = v.weeks.filter((w) => w.restatedNote);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-6 py-6">
      <div className="grid gap-4 md:grid-cols-4">
        {showBalance ? (
          <Stat
            label="Balance"
            value={money(s.balance)}
            note={
              runwayDays !== null
                ? `about ${runwayDays} days at the current pace (${money0(s.dailySpendPace)}/day incl. fee)`
                : `current pace ${money0(s.dailySpendPace)}/day incl. fee`
            }
            tone={s.balance! < 0 ? "bad" : undefined}
          />
        ) : (
          <Stat label="Balance" value={<span className="text-base font-normal text-muted">Temporarily unavailable</span>} />
        )}
        <Stat
          label={`Cost per new customer, week ${s.lastFullWeek ?? "–"}`}
          value={money(s.cpaNewLastFullWeek)}
          note={`last 4 weeks ${money(s.cpaNewLast4Weeks)}`}
        />
        <Stat label={`New customers, week ${s.lastFullWeek ?? "–"}`} value={num(s.newCustomersLastFullWeek)} />
        {s.spendThisMonth !== null ? (
          <Stat label={`Ad spend in ${monthName(v.asOf.today)} so far`} value={money0(s.spendThisMonth)} />
        ) : (
          <Stat
            label={s.currentWeek ? `Ad spend, week ${s.currentWeek.week} so far` : "Ad spend this week"}
            value={money0(s.currentWeek?.spend)}
            note={s.currentWeek ? `${s.currentWeek.daysWithData} of 7 days` : undefined}
          />
        )}
      </div>

      {restated.length > 0 && (
        <div className="rounded-xl border border-accent/40 bg-accent-soft px-5 py-3 text-sm">
          <div className="font-semibold">Updated figures</div>
          <ul className="mt-1 space-y-0.5">
            {restated.map((w) => (
              <li key={w.week}>
                Week {w.week}: {w.restatedNote}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!totals ? (
        <Unavailable title="Weekly report" />
      ) : (
        <>
          <Panel title="Cost per new customer, by week">
            <CpaChart
              points={full.map((w) => ({ week: w.week, label: `${shortDate(w.startDate)} – ${shortDate(w.endDate)}`, cpaNew: w.cpaNew }))}
            />
          </Panel>

          <Panel title="Weekly report" right="newest first">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-3 text-left">Week</th>
                    {showBalance && <th className="px-2">Top-up</th>}
                    <th className="px-2">Ad spend</th>
                    <th className="px-2">Mgmt fee</th>
                    {showBalance && <th className="px-2">Balance</th>}
                    <th className="px-2">Impressions</th>
                    <th className="px-2">Clicks</th>
                    <th className="px-2">CPM</th>
                    <th className="px-2">CTR</th>
                    <th className="px-2" title="Purchases reported by Meta's own attribution">
                      Meta purch.
                    </th>
                    <th className="px-2">Orders</th>
                    <th className="px-2">New cust.</th>
                    <th className="px-2">Revenue</th>
                    <th className="px-2">CPA</th>
                    <th className="px-2">CPA new</th>
                    <th className="px-2">AOV</th>
                  </tr>
                </thead>
                <tbody>
                  {v.weeks.map((w) => {
                    const nt = (
                      <Tag tone="warn" title="Not tracked">
                        n/t
                      </Tag>
                    );
                    return (
                      <tr key={`${w.year}-${w.week}`} className="border-b border-line/60 align-top">
                        <td className="py-2 pr-3 text-left whitespace-nowrap">
                          <div className="font-medium">
                            W{w.week} {w.partial && <Tag tone="info">to date · {w.daysWithData}/7 days</Tag>}{" "}
                            {w.restatedNote && (
                              <Tag tone="info" title={w.restatedNote}>
                                updated
                              </Tag>
                            )}{" "}
                            {w.trackingGap && <Tag tone="warn">not tracked</Tag>}
                          </div>
                          <div className="text-xs text-muted">
                            {shortDate(w.startDate)} – {shortDate(w.endDate)}
                          </div>
                        </td>
                        {showBalance && <td className="px-2">{w.topUp ? money0(w.topUp) : ""}</td>}
                        <td className="px-2">{money(w.spend)}</td>
                        <td className="px-2">{money(w.managementFee)}</td>
                        {showBalance && <td className={`px-2 ${w.balance! < 0 ? "text-critical-text" : ""}`}>{money(w.balance)}</td>}
                        <td className="px-2">{num(w.impressions)}</td>
                        <td className="px-2">{num(w.linkClicks)}</td>
                        <td className="px-2">{money(w.cpm)}</td>
                        <td className="px-2">{pct(w.ctr, 2)}</td>
                        <td className="px-2">{num(w.metaPurchases)}</td>
                        <td className="px-2">{w.orders === null ? nt : num(w.orders)}</td>
                        <td className="px-2">{w.newCustomers === null ? nt : num(w.newCustomers)}</td>
                        <td className="px-2">{w.revenue === null ? nt : money0(w.revenue)}</td>
                        <td className="px-2">{money(w.cpa)}</td>
                        <td className="px-2 font-medium">
                          {money(w.cpaNew)}
                        </td>
                        <td className="px-2">{money(w.aov)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="font-semibold">
                  <tr>
                    <td className="py-2 pr-3 text-left">Since launch</td>
                    {showBalance && <td className="px-2">{money0(totals.topUps)}</td>}
                    <td className="px-2">{money0(totals.spend)}</td>
                    <td className="px-2">{money0(totals.managementFee)}</td>
                    <td className="px-2" colSpan={showBalance ? 6 : 5}></td>
                    <td className="px-2">{num(totals.orders)}</td>
                    <td className="px-2">{num(totals.newCustomers)}</td>
                    <td className="px-2">{money0(totals.revenue)}</td>
                    <td className="px-2">{money(totals.cpa)}</td>
                    <td className="px-2">{money(totals.cpaNew)}</td>
                    <td className="px-2">{money(totals.aov)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {v.totalsNote && (
              <p className="mt-3 rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-sm">
                <span aria-hidden>ⓘ </span>
                {v.totalsNote}
              </p>
            )}
            <ul className="mt-3 space-y-1 text-xs text-muted">
              {showBalance && (
                <li>Balance = top-ups minus ad spend minus the management fee.</li>
              )}
              <li>CPA = ad spend ÷ orders. CPA new = ad spend ÷ new customers. Totals are calculated from the summed numbers.</li>
              {totals.untrackedWeeks > 0 && (
                <li>n/t = not tracked. Weeks without order tracking are left out of CPA and AOV, instead of counting as zero sales.</li>
              )}
              <li>Meta purchases come from Meta&apos;s attribution and orders from your store, so the two can differ slightly.</li>
            </ul>
          </Panel>
        </>
      )}

      {v.hidden.includes("campaigns") ? (
        <Unavailable title="Campaigns" />
      ) : v.campaigns ? (
        <Panel title={`Campaigns, last ${v.campaignWindowDays} days`}>
          <CampaignTable
            rows={v.campaigns.map((c) => ({
              campaign: c.campaign,
              spend: c.spend,
              share: c.spend / v.campaigns!.reduce((s, x) => s + x.spend, 0),
              newCustomers: c.newCustomers,
              cpaNew: c.cpaNew,
              ctr: c.ctr,
            }))}
          />
        </Panel>
      ) : (
        <Panel title="Campaigns">
          <p className="text-sm text-muted">A campaign breakdown is not available for your account yet.</p>
        </Panel>
      )}

      <p className="text-center text-xs text-muted">
        Report as of {longDate(v.asOf.today)}, with data through {longDate(v.asOf.dataThrough)}.
      </p>
    </main>
  );
}
