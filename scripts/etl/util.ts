import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { RawCell, RawSheet } from "./import";

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Excel stores dates as days since 1899-12-30. */
export function excelSerialToIso(serial: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}

export function isMonday(iso: string): boolean {
  return new Date(iso + "T00:00:00Z").getUTCDay() === 1;
}

/** Strict: only real numbers pass. Text such as "$4,450.55" is reported, not guessed. */
export function strictNumber(v: RawCell): { value: number | null; problem: string | null } {
  if (v === null || v === "") return { value: null, problem: null };
  if (typeof v === "number") return { value: v, problem: null };
  return { value: null, problem: `text "${v}" where a number was expected` };
}

/** Strict: only Excel date serials pass. Text dates are reported, not guessed. */
export function strictDate(v: RawCell): { value: string | null; problem: string | null } {
  if (v === null || v === "") return { value: null, problem: null };
  if (typeof v === "number") return { value: excelSerialToIso(v), problem: null };
  return { value: null, problem: `text "${v}" where a date was expected` };
}

export function loadRawSheets(dir = path.join("data", "raw")): RawSheet[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as RawSheet);
}
