/**
 * Admin only: hide a section of the report from this brand for up to 7 days,
 * see what is hidden now, end a hide early, and read the full log.
 * Plain HTML forms posting to /api/admin/hides, so no JavaScript is needed.
 */
import {
  ERROR_TEXT,
  HIDE_DAYS,
  REASON_MIN,
  SECTIONS,
  SECTION_KEYS,
  stateOf,
  type HideError,
  type HideRecord,
  type SectionKey,
} from "@/lib/hides/rules";
import { Panel, Tag } from "./ui";

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(iso)) + " UTC";

const input = "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none";

export function HidePanel({
  brandId,
  brandName,
  log,
  message,
  now,
  offer = SECTION_KEYS,
}: {
  offer?: readonly SectionKey[]; // sections this brand actually has
  brandId: string;
  brandName: string;
  log: HideRecord[]; // newest first
  message: string | undefined; // ?hide=… code from the last form post
  now: Date;
}) {
  const active = log.filter((h) => stateOf(h, now) === "active");
  const free = offer.filter((k) => !active.some((h) => h.section === k));
  const ok =
    message === "hidden"
      ? "Hidden. The brand no longer receives this section."
      : message === "removed"
        ? "Ended. The brand sees this section again."
        : null;
  const err = message && !ok && message in ERROR_TEXT ? ERROR_TEXT[message as HideError] : null;

  return (
    <div id="visibility">
      <Panel title="Hide from the brand" right={`ends by itself after ${HIDE_DAYS} days`}>
        {ok && <p className="mb-3 rounded-md bg-green-50 px-3 py-2 text-sm text-good-text">✓ {ok}</p>}
        {err && <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-critical-text">✕ {err}</p>}

        {active.length > 0 ? (
          <ul className="mb-4 space-y-2">
            {active.map((h) => (
              <li key={h.id} className="rounded-lg border-l-4 border-warning bg-amber-50 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold">{SECTIONS[h.section].label}</span>
                  <span>is hidden from {brandName}</span>
                  <span className="text-muted">until {when(h.expiresAt)}</span>
                </div>
                <p className="mt-1">
                  “{h.reason}”{" "}
                  <span className="text-muted">
                    ({h.hiddenBy}, {when(h.createdAt)})
                  </span>
                </p>
                <form method="post" action="/api/admin/hides/remove" className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={h.id} />
                  <input type="hidden" name="brandId" value={brandId} />
                  <input
                    name="removedBy"
                    required
                    maxLength={60}
                    placeholder="Your name"
                    aria-label="Your name"
                    className={`${input} max-w-48`}
                  />
                  <button className="rounded-md border border-line bg-surface px-3 py-2 text-sm hover:border-brand">
                    Show it again now
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 text-sm text-muted">Nothing is hidden: {brandName} sees its full report.</p>
        )}

        {free.length > 0 && (
          <form
            method="post"
            action="/api/admin/hides"
            className="grid gap-3 rounded-lg bg-page p-4 md:grid-cols-[14rem_1fr_12rem_auto] md:items-end"
          >
            <input type="hidden" name="brandId" value={brandId} />
            <label className="text-sm">
              <span className="mb-1 block font-medium">Section</span>
              <select name="section" required className={input}>
                {free.map((k) => (
                  <option key={k} value={k}>
                    {SECTIONS[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Reason (kept in the log)</span>
              <input
                name="reason"
                required
                minLength={REASON_MIN}
                maxLength={500}
                placeholder="Why, and what you're doing about it"
                className={input}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Your name</span>
              <input name="hiddenBy" required maxLength={60} className={input} />
            </label>
            <button className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
              Hide for {HIDE_DAYS} days
            </button>
            <p className="text-xs text-muted md:col-span-4">
              The brand will see “temporarily unavailable” instead. The hidden numbers are removed on the server, so they never reach the
              brand’s browser. Use “See what the brand sees” to check.
            </p>
          </form>
        )}

        {log.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium">Log ({log.length})</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="py-1.5 pr-3 font-medium">Section</th>
                    <th className="pr-3 font-medium">Reason</th>
                    <th className="pr-3 font-medium">Hidden by</th>
                    <th className="pr-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {log.map((h) => {
                    const st = stateOf(h, now);
                    return (
                      <tr key={h.id} className="border-b border-line/60 align-top last:border-0">
                        <td className="py-1.5 pr-3 whitespace-nowrap">{SECTIONS[h.section].label}</td>
                        <td className="pr-3">{h.reason}</td>
                        <td className="pr-3 whitespace-nowrap">
                          {h.hiddenBy}
                          <div className="text-xs text-muted">{when(h.createdAt)}</div>
                        </td>
                        <td className="pr-3 whitespace-nowrap">
                          {st === "active" && <Tag tone="warn">hidden until {when(h.expiresAt)}</Tag>}
                          {st === "expired" && <Tag>ended by itself {when(h.expiresAt)}</Tag>}
                          {st === "removed" && (
                            <Tag tone="info">
                              ended by {h.removedBy} {when(h.removedAt!)}
                            </Tag>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </Panel>
    </div>
  );
}
