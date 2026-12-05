/**
 * Step 1 of the data pipeline: read the spreadsheet AS-IS.
 *
 * No fixes happen here. Every cell is copied with its original value and
 * cell address, so anyone can compare data/raw/*.json with the Excel file.
 * Fixes are applied later in clean.ts, each one logged.
 *
 * Usage: npx tsx scripts/etl/import.ts [path-to-xlsx]
 */
import ExcelJS from "exceljs";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";

export type RawCell = string | number | null;
export type RawRow = { row: number; cells: Record<string, RawCell>; addr: Record<string, string> };
export type RawSheet = {
  sheet: string;
  kind: "brands" | "internal-weekly" | "brand-weekly" | "daily" | "unknown";
  brandName: string | null;
  title: string;
  headers: string[];
  rows: RawRow[];
};

/** Tab names follow a pattern, so new brands are picked up automatically. */
export function classifySheet(name: string): { kind: RawSheet["kind"]; brandName: string | null } {
  if (name.trim().toLowerCase() === "brands") return { kind: "brands", brandName: null };
  let m = name.match(/^INT\s*-\s*(.+?)\s+weekly$/i);
  if (m) return { kind: "internal-weekly", brandName: m[1].trim() };
  m = name.match(/^BRAND\s*-\s*(.+?)\s+weekly$/i);
  if (m) return { kind: "brand-weekly", brandName: m[1].trim() };
  m = name.match(/^Daily\s*-\s*(.+)$/i);
  if (m) return { kind: "daily", brandName: m[1].trim() };
  return { kind: "unknown", brandName: null };
}

function cellValue(v: ExcelJS.CellValue): RawCell {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return String(v);
  if (v instanceof Date) {
    // Keep the original Excel serial number, so nothing is re-interpreted here.
    const serial = v.getTime() / 86400000 + 25569;
    return Math.round(serial * 1e6) / 1e6;
  }
  if (typeof v === "object" && "richText" in v) return v.richText.map((t) => t.text).join("");
  if (typeof v === "object" && "result" in v) return cellValue(v.result as ExcelJS.CellValue);
  if (typeof v === "object" && "text" in v) return String(v.text);
  return String(v);
}

export async function importWorkbook(file: string): Promise<RawSheet[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const sheets: RawSheet[] = [];
  wb.eachSheet((ws) => {
    const { kind, brandName } = classifySheet(ws.name);
    const title = String(cellValue(ws.getRow(1).getCell(1).value) ?? "");
    const headerRow = ws.getRow(2);
    const headers: string[] = [];
    headerRow.eachCell({ includeEmpty: false }, (c, col) => {
      headers[col - 1] = String(cellValue(c.value) ?? "").trim();
    });
    const rows: RawRow[] = [];
    for (let r = 3; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const cells: Record<string, RawCell> = {};
      const addr: Record<string, string> = {};
      let any = false;
      headers.forEach((h, i) => {
        if (!h) return;
        const c = row.getCell(i + 1);
        const v = cellValue(c.value);
        cells[h] = v;
        addr[h] = c.address;
        if (v !== null && v !== "") any = true;
      });
      if (any) rows.push({ row: r, cells, addr });
    }
    sheets.push({ sheet: ws.name, kind, brandName, title, headers: headers.filter(Boolean), rows });
  });
  return sheets;
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function main() {
  const file = process.argv[2] ?? "weekly-and-daily-reports.xlsx";
  const outDir = path.join("data", "raw");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const sheets = await importWorkbook(file);
  for (const s of sheets) {
    writeFileSync(path.join(outDir, `${slugify(s.sheet)}.json`), JSON.stringify(s, null, 2) + "\n");
    console.log(`${s.sheet.padEnd(28)} ${s.kind.padEnd(16)} ${s.rows.length} rows`);
  }
  const unknown = sheets.filter((s) => s.kind === "unknown");
  if (unknown.length) console.warn("WARNING: unrecognised tabs:", unknown.map((s) => s.sheet));
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join("etl", "import.ts"))) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
