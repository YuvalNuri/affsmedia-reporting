import Link from "next/link";
import type { AttentionItem, Severity } from "@/lib/attention";
import { SeverityTag, severityBorder } from "./ui";

const GROUP: Record<Severity, string> = {
  red: "Urgent",
  amber: "Watch",
  opportunity: "Opportunities",
  info: "For your information",
};

/**
 * One line per item; click a line to open the details, next step and
 * internal note. Plain HTML <details>, so it works without JavaScript.
 */
export function AttentionList({
  items,
  notes,
  showBrand = true,
}: {
  items: AttentionItem[];
  notes: Record<string, string>; // brandId -> internal note (admin only)
  showBrand?: boolean;
}) {
  if (!items.length) return <p className="text-sm text-muted">Nothing needs attention.</p>;
  const groups = (Object.keys(GROUP) as Severity[])
    .map((s) => ({ s, list: items.filter((a) => a.severity === s) }))
    .filter((g) => g.list.length);

  return (
    <div className="space-y-4">
      {groups.map(({ s, list }) => (
        <div key={s}>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            {GROUP[s]} ({list.length})
          </h3>
          <ul className="space-y-1.5">
            {list.map((a) => (
              <li key={a.id}>
                <details className={`group rounded-lg border-l-4 bg-surface ring-1 ring-line ${severityBorder(a.severity)}`}>
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-page [&::-webkit-details-marker]:hidden">
                    <SeverityTag severity={a.severity} />
                    {showBrand && <span className="font-semibold whitespace-nowrap">{a.brandName}</span>}
                    <span className="min-w-0 flex-1">{a.title}</span>
                    <span aria-hidden className="text-muted transition-transform group-open:rotate-90">
                      ›
                    </span>
                  </summary>
                  <div className="space-y-1.5 border-t border-line px-4 py-3 text-sm">
                    <p className="text-muted">{a.detail}</p>
                    <p>
                      <span className="font-medium">Next step:</span> {a.action}
                    </p>
                    {a.showInternalNote && notes[a.brandId] && (
                      <p className="rounded-md bg-amber-50 px-3 py-2">
                        <span className="font-medium">Internal note:</span> {notes[a.brandId]}
                      </p>
                    )}
                    {showBrand && (
                      <Link href={`/admin/brands/${a.brandId}`} className="inline-block font-medium text-brand hover:underline">
                        Open {a.brandName} →
                      </Link>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
