import { money, money0, num, pct } from "@/lib/format";

export type CampaignRow = {
  campaign: string;
  spend: number;
  share: number;
  newCustomers: number;
  cpaNew: number | null;
  ctr: number | null;
};

/** Spend share as a thin bar; CPA coloured only with a text label beside it. */
export function CampaignTable({ rows, target }: { rows: CampaignRow[]; target?: number }) {
  return (
    <table className="w-full text-right text-sm">
      <thead className="text-xs text-muted">
        <tr className="border-b border-line">
          <th className="py-2 text-left">Campaign</th>
          <th className="px-2">Spend</th>
          <th className="w-40 px-2 text-left">Share of spend</th>
          <th className="px-2">CTR</th>
          <th className="px-2">New customers</th>
          <th className="px-2">CPA new customer</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const over = target !== undefined && r.cpaNew !== null && r.cpaNew > target;
          return (
            <tr key={r.campaign} className="border-b border-line/60">
              <td className="py-2 text-left font-medium">{r.campaign}</td>
              <td className="px-2">{money0(r.spend)}</td>
              <td className="px-2">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-page">
                    <div className="h-2 rounded-full bg-series" style={{ width: `${Math.round(r.share * 100)}%` }} />
                  </div>
                  <span className="w-9 text-xs text-muted">{pct(r.share)}</span>
                </div>
              </td>
              <td className="px-2">{pct(r.ctr, 2)}</td>
              <td className="px-2">{num(r.newCustomers)}</td>
              <td className={`px-2 font-medium ${target === undefined ? "" : over ? "text-critical-text" : "text-good-text"}`}>
                {money(r.cpaNew)}{" "}
                {target !== undefined && (
                  <span className="text-xs font-normal text-muted">{r.cpaNew === null ? "" : over ? "above target" : "on target"}</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
