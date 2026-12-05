/**
 * Small at-a-glance visuals for the dashboard cards. Each one carries its
 * own text label, so nothing is read from color alone.
 */
import { money0 } from "@/lib/format";

/** CPA per new customer over recent weeks, with the target as a dashed line. */
export function CpaSparkline({ points, target }: { points: { week: number; cpaNew: number | null }[]; target: number }) {
  const W = 160;
  const H = 48;
  const P = 4;
  const values = points.map((p) => p.cpaNew).filter((v): v is number => v !== null);
  if (!values.length) return null;
  // A trend line, so the scale fits the data (and the target) rather than starting at 0.
  const hi = Math.max(target, ...values);
  const lo = Math.min(target, ...values);
  const padY = (hi - lo) * 0.15 || hi * 0.1;
  const min = lo - padY;
  const max = hi + padY;
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, points.length - 1);
  const y = (v: number) => P + (1 - (v - min) / (max - min)) * (H - 2 * P);
  const segs: string[] = [];
  let cur = "";
  points.forEach((p, i) => {
    if (p.cpaNew === null) {
      if (cur) segs.push(cur);
      cur = "";
    } else cur += `${cur ? "L" : "M"}${x(i).toFixed(1)},${y(p.cpaNew).toFixed(1)}`;
  });
  if (cur) segs.push(cur);
  const lastIdx = points.findLastIndex((p) => p.cpaNew !== null);
  const first = points[0]?.week;
  const last = points.at(-1)?.week;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-1 h-12 w-full"
      role="img"
      aria-label={`Cost per new customer, weeks ${first} to ${last}, against a ${money0(target)} target`}
    >
      <line x1={P} x2={W - P} y1={y(target)} y2={y(target)} stroke="var(--text-secondary)" strokeWidth={1} strokeDasharray="3 3" />
      {segs.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {lastIdx >= 0 && (
        <circle cx={x(lastIdx)} cy={y(points[lastIdx].cpaNew!)} r={3.5} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={1.5} />
      )}
    </svg>
  );
}

/** How many days the current balance lasts, on a 0–30 day scale. */
export function RunwayMeter({ days, balance }: { days: number | null; balance: number }) {
  const onCredit = balance < 0 || days === null;
  const d = onCredit ? 0 : days!;
  const tone = onCredit || d < 7 ? "bg-critical" : d < 14 ? "bg-warning" : "bg-good";
  const fill = onCredit ? 100 : Math.max(4, Math.min(100, (d / 30) * 100));
  return (
    <div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-page ring-1 ring-line" aria-hidden>
        <div className={`h-full rounded-full ${tone} ${onCredit ? "opacity-30" : ""}`} style={{ width: `${fill}%` }} />
      </div>
      <div className={`mt-1 text-xs ${onCredit || d < 7 ? "font-medium text-critical-text" : d < 14 ? "text-warning-text" : "text-muted"}`}>
        {onCredit ? "No budget left: spending on credit" : d >= 30 ? "30+ days of budget left" : `~${Math.floor(d)} days of budget left`}
      </div>
    </div>
  );
}
