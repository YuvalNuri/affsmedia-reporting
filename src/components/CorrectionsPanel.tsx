import type { CorrectionGroup } from "@/lib/corrections";
import { Panel, Tag } from "./ui";

/** Data fixes for one brand: one card per kind of problem, details on click. */
export function CorrectionsPanel({ groups, cellCount }: { groups: CorrectionGroup[]; cellCount: number }) {
  if (!groups.length)
    return (
      <Panel title="Data fixes">
        <p className="text-sm text-muted">The spreadsheet data for this brand needed no fixes.</p>
      </Panel>
    );
  const brandWeeks = [...new Set(groups.filter((g) => g.issue === "D2").flatMap((g) => g.weeks))];

  return (
    <Panel title="Data fixes" right={`${groups.length} problems found in the spreadsheets · ${cellCount} values changed`}>
      <p className="mb-4 text-sm text-muted">
        Problems we found in this brand’s spreadsheet data and how we fixed them. The numbers on this page already include these fixes.
        {brandWeeks.length > 0 && (
          <>
            {" "}
            The brand sees <strong className="text-ink">“Updated figures”</strong> on {brandWeeks.join(", ")}.
          </>
        )}
      </p>
      <ul className="space-y-2">
        {groups.map((g) => (
          <li key={g.issue}>
            <details className="group rounded-lg ring-1 ring-line">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-page [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="text-muted transition-transform group-open:rotate-90">
                  ›
                </span>
                <span className="font-medium">{g.title}</span>
                {g.weeks.map((w) => (
                  <Tag key={w}>{w}</Tag>
                ))}
                {g.highlight && <Tag tone="warn">{g.highlight}</Tag>}
                <span className="ml-auto flex items-center gap-2 text-xs text-muted">
                  {g.brandSees ? <Tag tone="info">brand sees a label</Tag> : <span>internal only</span>}
                  <span>· {g.issue}</span>
                </span>
              </summary>
              <div className="space-y-3 border-t border-line px-4 py-3 text-sm">
                <p>{g.explanation}</p>
                {g.brandSees && (
                  <p>
                    <span className="font-medium">What the brand sees:</span> {g.brandSees}
                  </p>
                )}
                <table className="w-full max-w-2xl text-left">
                  <thead className="text-xs text-muted">
                    <tr className="border-b border-line">
                      <th className="py-1.5 pr-4 font-medium">What changed</th>
                      <th className="pr-4 font-medium">In the spreadsheet</th>
                      <th className="font-medium">Now</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.changes.map((c, i) => (
                      <tr key={i} className="border-b border-line/60 align-top last:border-0">
                        <td className="py-1.5 pr-4">{c.what}</td>
                        <td className="pr-4 text-muted line-through decoration-muted/40">{c.before}</td>
                        <td className="font-medium">{c.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {g.moreChanges > 0 && <p className="text-xs text-muted">…and {g.moreChanges} more of the same kind.</p>}
                <p className="text-xs text-muted">Issue {g.issue} in docs/data-issues.md has the full evidence.</p>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
