/**
 * Temporarily hiding a section of a brand's report.
 *
 * The rules (agreed in the plan):
 *  - only the admin can hide, and must give a reason and their name
 *  - every hide is kept in a log: who, what, why, when, and who ended it
 *  - a hide ends by itself after 7 days, or earlier if the admin removes it
 *  - hidden data is removed on the server, so it is never sent to the brand
 *
 * This file has no storage and no clock of its own: "now" is passed in, so the
 * 7-day expiry can be tested without waiting a week.
 */

export const HIDE_DAYS = 7;

/** The sections that can be hidden. Adding one here also needs a line in toBrandView(). */
export const SECTIONS = {
  balance: {
    label: "Balance and top-ups",
    description: "Balance, daily spending pace, and the top-up and balance columns.",
  },
  campaigns: {
    label: "Campaign breakdown",
    description: "The campaigns table.",
  },
  weekly: {
    label: "Weekly report and chart",
    description: "The weekly table, its totals, and the cost-per-customer chart.",
  },
} as const;
export type SectionKey = keyof typeof SECTIONS;
export const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];
export const isSection = (s: string): s is SectionKey => (SECTION_KEYS as string[]).includes(s);

export type HideRecord = {
  id: string;
  brandId: string;
  section: SectionKey;
  reason: string;
  hiddenBy: string;
  createdAt: string; // ISO date-time
  expiresAt: string; // createdAt + 7 days
  removedAt: string | null;
  removedBy: string | null;
};

export type HideState = "active" | "expired" | "removed";

export function stateOf(h: HideRecord, now: Date): HideState {
  if (h.removedAt) return "removed";
  return now.getTime() < Date.parse(h.expiresAt) ? "active" : "expired";
}

/** Sections hidden from one brand right now. */
export function activeSections(log: HideRecord[], brandId: string, now: Date): SectionKey[] {
  const out = new Set<SectionKey>();
  for (const h of log) if (h.brandId === brandId && stateOf(h, now) === "active") out.add(h.section);
  return SECTION_KEYS.filter((k) => out.has(k));
}

export const REASON_MIN = 10;
export const REASON_MAX = 500;
export const NAME_MAX = 60;

export type HideError = "unknown-brand" | "bad-section" | "missing-reason" | "missing-name" | "already-hidden" | "not-found" | "not-active";

/** Checks a hide request and builds the log entry. Never trusts the input's shape. */
export function newHide(
  input: { brandId: unknown; section: unknown; reason: unknown; hiddenBy: unknown },
  ctx: { brandExists: (id: string) => boolean; log: HideRecord[]; now: Date; id: string },
): HideRecord | HideError {
  const brandId = typeof input.brandId === "string" ? input.brandId : "";
  const section = typeof input.section === "string" ? input.section : "";
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const hiddenBy = typeof input.hiddenBy === "string" ? input.hiddenBy.trim() : "";
  if (!ctx.brandExists(brandId)) return "unknown-brand";
  if (!isSection(section)) return "bad-section";
  if (reason.length < REASON_MIN) return "missing-reason";
  if (!hiddenBy) return "missing-name";
  if (activeSections(ctx.log, brandId, ctx.now).includes(section)) return "already-hidden";
  return {
    id: ctx.id,
    brandId,
    section,
    reason: reason.slice(0, REASON_MAX),
    hiddenBy: hiddenBy.slice(0, NAME_MAX),
    createdAt: ctx.now.toISOString(),
    expiresAt: new Date(ctx.now.getTime() + HIDE_DAYS * 24 * 3600 * 1000).toISOString(),
    removedAt: null,
    removedBy: null,
  };
}

/** Ends a hide early. The entry stays in the log, marked as removed. */
export function endHide(log: HideRecord[], id: unknown, removedBy: unknown, now: Date): HideRecord | HideError {
  const h = log.find((x) => x.id === id);
  if (!h) return "not-found";
  if (stateOf(h, now) !== "active") return "not-active";
  const by = typeof removedBy === "string" ? removedBy.trim() : "";
  if (!by) return "missing-name";
  return { ...h, removedAt: now.toISOString(), removedBy: by.slice(0, NAME_MAX) };
}

export const ERROR_TEXT: Record<HideError | "no-storage", string> = {
  "unknown-brand": "That brand doesn't exist.",
  "bad-section": "Choose a section to hide.",
  "missing-reason": `Write a reason (at least ${REASON_MIN} characters).`,
  "missing-name": "Write your name, so the log shows who did it.",
  "already-hidden": "That section is already hidden from this brand.",
  "not-found": "That hide was not found.",
  "not-active": "That hide has already ended.",
  "no-storage": "Hiding is not set up on this server yet (no storage configured).",
};
