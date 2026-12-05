import Link from "next/link";
import type { AttentionItem } from "@/lib/attention";
import { SeverityTag, severityBorder } from "./ui";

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
  return (
    <ul className="space-y-2">
      {items.map((a) => (
        <li key={a.id} className={`rounded-lg border-l-4 bg-surface px-4 py-3 ring-1 ring-line ${severityBorder(a.severity)}`}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <SeverityTag severity={a.severity} />
            {showBrand && (
              <Link href={`/admin/brands/${a.brandId}`} className="font-semibold hover:underline">
                {a.brandName}
              </Link>
            )}
            <span className="font-medium">{a.title}</span>
          </div>
          <p className="mt-1 text-sm text-muted">{a.detail}</p>
          <p className="mt-1 text-sm">
            <span className="font-medium">Next step:</span> {a.action}
          </p>
          {a.showInternalNote && notes[a.brandId] && (
            <p className="mt-2 rounded-md bg-page px-3 py-2 text-sm">
              <span className="font-medium">Internal note:</span> {notes[a.brandId]}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
