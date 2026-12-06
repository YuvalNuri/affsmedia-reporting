"use client";
/**
 * CPA (new customer) per full week, with the brand's target as a reference
 * line. One series, so no legend: the title names it. Hover shows the week.
 * Weeks without order tracking are a gap in the line, not a zero.
 */
import { useState } from "react";

export type CpaPoint = { week: number; label: string; cpaNew: number | null };

const W = 640;
const H = 220;
const PAD = { top: 16, right: 88, bottom: 28, left: 48 };

const fmt = (n: number) => `$${n.toFixed(2)}`;

/** `target` is optional: the brand portal has no target (it is not in the brand's sheet). */
export function CpaChart({ points, target }: { points: CpaPoint[]; target?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!points.length) return null;
  const values = points.map((p) => p.cpaNew).filter((v): v is number => v !== null);
  const raw = Math.max(target ?? 0, ...values) * 1.1;
  const step = [5, 10, 20, 25, 50, 100, 200].find((s) => raw / s <= 4) ?? 500;
  const max = Math.ceil(raw / step) * step;
  const x = (i: number) => PAD.left + (i * (W - PAD.left - PAD.right)) / Math.max(1, points.length - 1);
  const y = (v: number) => PAD.top + (1 - v / max) * (H - PAD.top - PAD.bottom);
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);

  // Line segments, broken where a week has no tracked orders.
  const segments: string[] = [];
  let cur: string[] = [];
  points.forEach((p, i) => {
    if (p.cpaNew === null) {
      if (cur.length) segments.push(cur.join(" "));
      cur = [];
    } else cur.push(`${cur.length ? "L" : "M"}${x(i).toFixed(1)},${y(p.cpaNew).toFixed(1)}`);
  });
  if (cur.length) segments.push(cur.join(" "));

  const h = hover !== null ? points[hover] : null;
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`CPA per new customer by week${target !== undefined ? `, target ${fmt(target)}` : ""}`}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--text-secondary)">
              ${t}
            </text>
          </g>
        ))}
        {target !== undefined && (
          <>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(target)}
              y2={y(target)}
              stroke="var(--text-secondary)"
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <text x={W - PAD.right + 6} y={y(target) + 4} fontSize={11} fill="var(--text-primary)">
              Target {fmt(target)}
            </text>
          </>
        )}
        {segments.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />
        ))}
        {points.map((p, i) => (
          <g key={p.week}>
            {p.cpaNew !== null && (
              <circle
                cx={x(i)}
                cy={y(p.cpaNew)}
                r={hover === i ? 5 : 4}
                fill="var(--series-1)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
            )}
            {p.cpaNew === null && (
              <text x={x(i)} y={H - PAD.bottom - 6} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">
                n/t
              </text>
            )}
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--text-secondary)">
              W{p.week}
            </text>
            {/* Hit target wider than the mark */}
            <rect
              x={x(i) - (W - PAD.left - PAD.right) / Math.max(1, points.length - 1) / 2}
              y={PAD.top}
              width={(W - PAD.left - PAD.right) / Math.max(1, points.length - 1)}
              height={H - PAD.top - PAD.bottom}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          </g>
        ))}
        {h && hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--text-secondary)" strokeWidth={1} opacity={0.4} pointerEvents="none" />
        )}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-2 rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-md"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: hover > points.length / 2 ? "translateX(-105%)" : "translateX(5%)" }}
        >
          <div className="font-semibold">Week {h.week}</div>
          <div className="text-muted">{h.label}</div>
          <div className="mt-1">
            {h.cpaNew === null ? "Orders not tracked" : `${fmt(h.cpaNew)} per new customer`}
          </div>
          {h.cpaNew !== null && target !== undefined && (
            <div className="text-muted">
              {h.cpaNew <= target ? `${fmt(target - h.cpaNew)} under target` : `${fmt(h.cpaNew - target)} over target`}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
