import Link from "next/link";
import { requireAdminPage } from "@/lib/dal";
import { toAdminOverview } from "@/lib/views";
import { AttentionList } from "@/components/AttentionList";
import { AsOf, LevelPill, Panel, Stat, TopBar } from "@/components/ui";
import { money, money0, monthName, pct } from "@/lib/format";

export default async function AdminPage() {
  await requireAdminPage();
  const o = toAdminOverview();
  const notes = Object.fromEntries(o.cards.map((c) => [c.brand.id, c.brand.internalNotes]));
  const urgent = o.attention.filter((a) => a.severity === "red").length;
  const partialDays = o.cards[0]?.status.currentWeek?.daysWithData;

  return (
    <>
      <TopBar
        title="Morning overview"
        subtitle={
          <>
            <AsOf {...o.asOf} />
            {partialDays !== undefined && ` · this week so far: ${partialDays} of 7 days`}
          </>
        }
      />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-6 py-6">
        <div className="grid gap-4 md:grid-cols-3">
          {o.cards.map(({ brand, status: s, spendThisMonth, profitLast4Weeks }) => (
            <Link
              key={brand.id}
              href={`/admin/brands/${brand.id}`}
              className="group rounded-xl border border-line bg-surface p-5 hover:border-series"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-lg font-semibold group-hover:underline">{brand.name}</div>
                  <div className="text-xs text-muted">
                    {brand.vertical} · AM {brand.accountManager}
                  </div>
                </div>
                <LevelPill level={s.level} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-muted">CPA new customer (W{s.lastFullWeek?.week})</dt>
                  <dd
                    className={`text-lg font-semibold ${s.cpaStatus === "bad" ? "text-critical-text" : s.cpaStatus === "watch" ? "text-warning-text" : "text-good-text"}`}
                  >
                    {money(s.cpaNewLastFullWeek)}
                  </dd>
                  <dd className="text-xs text-muted">target {money0(brand.targetCpaNewCustomer)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Balance</dt>
                  <dd className={`text-lg font-semibold ${s.balance < 0 ? "text-critical-text" : ""}`}>{money0(s.balance)}</dd>
                  <dd className="text-xs text-muted">
                    {s.runwayDays === null ? "spending on credit" : `~${Math.floor(s.runwayDays)} days left`} · {money0(s.dailyBurn)}/day
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Spend in {monthName(o.asOf.today)}</dt>
                  <dd className="font-medium">{money0(spendThisMonth)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Our profit, last 4 weeks</dt>
                  <dd className="font-medium">{money0(profitLast4Weeks)}</dd>
                </div>
              </dl>
              {s.reasons.length > 0 && (
                <ul className="mt-3 space-y-0.5 text-sm">
                  {s.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              )}
            </Link>
          ))}
        </div>

        <Panel title="Needs attention today" right={`${urgent} urgent · ${o.attention.length} items`}>
          <AttentionList items={o.attention} notes={notes} />
        </Panel>

        <div className="grid gap-4 md:grid-cols-3">
          <Stat label="Ad spend, last full week" value={money0(o.totals.spendLastFullWeek)} note={`all brands, week ${o.cards[0]?.status.lastFullWeek?.week ?? "–"}`} />
          <Stat label="Management fees, last full week" value={money0(o.totals.feeLastFullWeek)} />
          <Stat
            label="Our profit, last full week"
            value={money0(o.totals.profitLastFullWeek)}
            note={`margin ${pct(o.totals.profitLastFullWeek / o.totals.feeLastFullWeek)} of fees`}
          />
        </div>
      </main>
    </>
  );
}
