import Link from "next/link";
import type { ReactNode } from "react";
import type { Level } from "@/lib/metrics";
import type { Severity } from "@/lib/attention";
import { longDate } from "@/lib/format";

export function TopBar({ title, subtitle, back }: { title: string; subtitle?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="border-t-4 border-b border-t-brand border-b-line bg-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
        <div>
          {back && (
            <Link href={back.href} className="text-sm font-medium text-brand hover:underline">
              ← {back.label}
            </Link>
          )}
          <h1 className="text-xl font-semibold text-brand">{title}</h1>
          {subtitle && <div className="text-sm text-muted">{subtitle}</div>}
        </div>
        <form method="post" action="/api/auth/logout">
          <button className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-brand hover:text-brand">Sign out</button>
        </form>
      </div>
    </header>
  );
}

export function AsOf({ today, dataThrough }: { today: string; dataThrough: string }) {
  return (
    <span>
      Today {longDate(today)} · data through {longDate(dataThrough)}
    </span>
  );
}

const LEVEL: Record<Level, { label: string; icon: string; cls: string }> = {
  red: { label: "Act today", icon: "●", cls: "bg-red-50 text-critical-text ring-critical/40" },
  amber: { label: "Watch", icon: "▲", cls: "bg-amber-50 text-warning-text ring-warning/60" },
  green: { label: "On track", icon: "✓", cls: "bg-green-50 text-good-text ring-good/40" },
};

export function LevelPill({ level }: { level: Level }) {
  const l = LEVEL[level];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${l.cls}`}>
      <span aria-hidden>{l.icon}</span>
      {l.label}
    </span>
  );
}

const SEVERITY: Record<Severity, { label: string; icon: string; cls: string }> = {
  red: { label: "Urgent", icon: "●", cls: "text-critical-text border-critical" },
  amber: { label: "Watch", icon: "▲", cls: "text-warning-text border-warning" },
  opportunity: { label: "Opportunity", icon: "↗", cls: "text-accent-text border-accent" },
  info: { label: "FYI", icon: "i", cls: "text-muted border-line" },
};

export function SeverityTag({ severity }: { severity: Severity }) {
  const s = SEVERITY[severity];
  return (
    <span className={`inline-flex min-w-24 items-center gap-1 text-xs font-semibold uppercase tracking-wide ${s.cls.split(" ")[0]}`}>
      <span aria-hidden>{s.icon}</span>
      {s.label}
    </span>
  );
}
export const severityBorder = (s: Severity) => SEVERITY[s].cls.split(" ")[1];

export function Panel({ title, children, right }: { title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      {(title || right) && (
        <div className="mb-3 flex items-baseline justify-between gap-4">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {right && <div className="text-sm text-muted">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "good" | "bad" | "warn" }) {
  const toneCls = tone === "bad" ? "text-critical-text" : tone === "warn" ? "text-warning-text" : tone === "good" ? "text-good-text" : "";
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${toneCls}`}>{value}</div>
      {note && <div className="mt-1 text-sm text-muted">{note}</div>}
    </div>
  );
}

export function Tag({ children, tone = "neutral", title }: { children: ReactNode; tone?: "neutral" | "warn" | "info"; title?: string }) {
  const cls =
    tone === "warn" ? "bg-amber-50 text-warning-text" : tone === "info" ? "bg-accent-soft text-accent-text" : "bg-page text-muted";
  return (
    <span title={title} className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>
      {children}
    </span>
  );
}
