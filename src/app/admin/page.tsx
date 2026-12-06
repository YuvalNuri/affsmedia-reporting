import Link from "next/link";
import { requireAdminPage } from "@/lib/dal";
import { toAdminOverview } from "@/lib/views";
import { AttentionList } from "@/components/AttentionList";
import { CpaSparkline, RunwayMeter } from "@/components/glance";
import { AsOf, LevelPill, Panel, Stat, TopBar } from "@/components/ui";
import { money, money0, pct } from "@/lib/format";
import { hiddenSectionsFor } from "@/lib/hides/store";
import { SECTIONS } from "@/lib/hides/rules";

export default async function AdminPage() {
  await requireAdminPage();
  const o = toAdminOverview();
  const notes = Object.fromEntries(o.cards.map((c) => [c.brand.id, c.brand.internalNotes]));
  const count = (l: string) => o.cards.filter((c) => c.status.level === l).length;
  const urgent = o.attention.filter((a) => a.severity === "red").length;
  const watch = o.attention.filter((a) => a.severity === "amber").length;
  const partialDays = o.cards[0]?.status.currentWeek?.daysWithData;
  const lastWeek = o.cards[0]?.status.lastFullWeek?.week;
  const hidden = Object.fromEntries(
    await Promise.all(o.cards.map(async (c) => [c.brand.id, await hiddenSectionsFor(c.brand.id)] as const)),
  );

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
        {/* 1. The headline: four numbers */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Brands"
            value={
              <span className="flex items-baseline gap-3">
                <span className="text-critical-text">{count("red")}</span>
                <span className="text-base font-normal text-muted">/</span>
                <span className="text-warning-text">{count("amber")}</span>
                <span className="text-base font-normal text-muted">/</span>
                <span className="text-good-text">{count("green")}</span>
              </span>
            }
            note="act today / watch / on track"
          />
          <Stat
            label="Needs attention today"
            value={`${urgent} urgent`}
            tone={urgent ? "bad" : "good"}
            note={`${watch} to watch · ${o.attention.length} items in all`}
          />
          <Stat label={`Ad spend, week ${lastWeek ?? "–"}`} value={money0(o.totals.spendLastFullWeek)} note="all brands, last full week" />
          <Stat
            label={`Our profit, week ${lastWeek ?? "–"}`}
            value={money0(o.totals.profitLastFullWeek)}
            note={`${pct(o.totals.profitLastFullWeek / o.totals.feeLastFullWeek)} of ${money0(o.totals.feeLastFullWeek)} fees`}
          />
        </div>

        {/* 2. One card per brand: status, the two numbers that matter, the main reason */}
        <section>
          <h2 className="mb-2 text-base font-semibold">Brands</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {o.cards.map(({ brand, status: s, cpaTrend, attentionCount }) => (
              <Link
                key={brand.id}
                href={`/admin/brands/${brand.id}`}
                className="group flex flex-col rounded-xl border border-line bg-surface p-5 transition hover:border-brand hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-lg font-semibold group-hover:underline">{brand.name}</div>
                    <div className="text-xs text-muted">{brand.vertical}</div>
                  </div>
                  <LevelPill level={s.level} />
                </div>
                {hidden[brand.id]?.length > 0 && (
                  <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-warning-text">
                    Hidden from brand: {hidden[brand.id].map((k) => SECTIONS[k].label).join(", ")}
                  </p>
                )}
                <p className="mt-2 min-h-5 text-sm">{s.reasons.length ? s.reasons.join(" · ") : "Budget and cost per customer on track"}</p>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-muted">Cost per new customer</div>
                    <div
                      className={`text-xl font-semibold ${s.cpaStatus === "bad" ? "text-critical-text" : s.cpaStatus === "watch" ? "text-warning-text" : "text-good-text"}`}
                    >
                      {money(s.cpaNewLastFullWeek)}
                    </div>
                    <div className="text-xs text-muted">
                      target {money0(brand.targetCpaNewCustomer)} · week {s.lastFullWeek?.week}
                    </div>
                    <CpaSparkline points={cpaTrend} target={brand.targetCpaNewCustomer} />
                  </div>
                  <div>
                    <div className="text-xs text-muted">Balance</div>
                    <div className={`text-xl font-semibold ${s.balance < 0 ? "text-critical-text" : ""}`}>{money0(s.balance)}</div>
                    <div className="mb-2 text-xs text-muted">spending {money0(s.dailyBurn)}/day</div>
                    <RunwayMeter days={s.runwayDays} balance={s.balance} />
                  </div>
                </div>

                <div className="flex-1" />
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                  <span className="text-muted">
                    {attentionCount ? `${attentionCount} item${attentionCount > 1 ? "s" : ""} to look at` : "Nothing to look at"}
                  </span>
                  <span className="font-medium text-brand">Details →</span>
                </div>
              </Link>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Line = cost per new customer over the last 8 full weeks; dashed line = target. Bar = days of budget left (full bar = 30+ days).
          </p>
        </section>

        {/* 3. The to-do list, one line each, click to open */}
        <Panel title="Needs attention today" right="click a line for details and next step">
          <AttentionList items={o.attention} notes={notes} />
        </Panel>
      </main>
    </>
  );
}
