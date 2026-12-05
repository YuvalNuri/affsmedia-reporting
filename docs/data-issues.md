# Data issues found in `weekly-and-daily-reports.xlsx`

This list was written and committed before any fix (tag `v0-data-issues`). Each fix was then applied as its own git commit, and every change has a before → after entry in `data/clean/corrections.json`.

## Status

| # | Issue | How it was handled | Where |
|---|---|---|---|
| D1 | Duplicate Nordwell week 44 | Row 9 removed; row 8 kept (matches daily) | `fix(data): D1`, `scripts/etl/fixes/d1-duplicate-weeks.ts` |
| D2 | Brand was sent wrong numbers | 3 weeks flagged "restated" with a brand-safe note | `fix(data): D2`, `d2-restated-weeks.ts` |
| D3 | TOTAL double-counts | TOTAL rows are never read; totals are calculated | base clean step |
| D4 | Nordwell week 47 missing a day | Rebuilt from daily; fee 779.30 → 917.57, flagged under-billed | `fix(data): D4`, `d4-rebuild-from-daily.ts` |
| D5 | Spend stored as text | Read as numbers (2 cells) | `fix(data): D5`, `d5-currency-text.ts` |
| D6 | Lumera week 45 tracking gap | Orders/new customers/revenue = not tracked (not 0); flagged | `fix(data): D6`, `d6-tracking-gap.ts` |
| D7 | TOTAL ratios averaged | Ratios always calculated from sums (in the app) | base clean step + app |
| D8 | Peak dates as text | Read as real dates (52 cells) | `fix(data): D8`, `d8-text-dates.ts` |
| D9 | Partial week 49 | 3 of 7 days recorded; flagged "week to date" | `fix(data): D9`, `d9-partial-week.ts` |
| D10 | Peak on credit | Handled in the app: true balance + admin alert | app |
| D11 | Internal fields next to brand data | Handled in the app: brand allow-list + tests | app |
| D12 | Meta purchases < orders | No fix (normal attribution difference) | app tooltip |
| D13 | No daily data for Peak | Flagged `no-daily-data`; listed as next step | base clean step |
| D14 | Floating-point noise | Rounded on display | app |
| D15 | Tab names are short brand names | Matched to the Brands tab by name prefix; ambiguous names are refused | base clean step |

`npm run etl && npm run validate` rebuilds the clean data and runs every check. Before the fixes, the checks fail 48 times; after them, all pass (`tests/etl.test.ts` proves both).

## How the data was checked
- All 9 tabs were read straight from the file. All cells are static values; there are no formulas.
- For every weekly row, every derived value was recomputed from the raw values: CPM, CTR, CPA, CPA (new customers), AOV, management fee, our profit, and the balance roll-forward `previous balance + top-up − spend − fee`.
- The daily tabs (Nordwell and Lumera) were summed per week and compared with the weekly rows for weeks 44–49.
- Every BRAND tab row was compared with the matching INT tab row.
- Every TOTAL row was compared with the sum of its weekly rows.

Dates: Excel serial 46356 = Mon 30 Nov 2026. Week 37 starts Mon 7 Sep 2026, and week 49 is 30 Nov – 6 Dec.

---

## Issues

### D1: Nordwell week 44 appears twice in the internal tab, with different results (high)
- **Evidence:** `INT - Nordwell weekly`, rows 8 and 9. Both rows have the same dates, spend (5,970.59), impressions, clicks, fee and costs. The conversions differ:

  | | Meta purchases | Orders | New customers | Revenue |
  |---|---|---|---|---|
  | Row 8 | 270 | 244 | 198 | 15,003.25 |
  | Row 9 | 262 | 233 | 189 | 14,328.10 |
  | Daily tab, sum of 26 Oct – 1 Nov | **270** | **244** | **198** | **15,003.25** |

- **Impact:** any total or chart that sums the tab counts week 44 twice.
- **Proposed fix:** keep row 8, because it matches the daily data exactly, and drop row 9.

### D2: The brand was sent the wrong version of Nordwell week 44 (high)
- **Evidence:** `BRAND - Nordwell weekly` row 8 has the row-9 version (233 orders, 189 new customers, 14,328.10 revenue).
- **Impact:** in the week-44 report, the brand saw 11 fewer orders, 9 fewer new customers and $675.15 less revenue than they really got. Their CPA looked worse than it was.
- **Proposed fix:** show the brand the corrected numbers, marked **"restated"** with a short reason.

### D3: The Nordwell internal TOTAL double-counts week 44 (high)
- **Evidence:** `INT - Nordwell` total spend is 71,858.96. The brand tab total is 65,888.37. The difference is 5,970.59, which is exactly one week 44. Impressions, clicks, fee (10,778.84), costs and profit (5,793.84) are inflated in the same way.
- **Impact:** internal spend, fee revenue and profit for Nordwell are overstated.
- **Proposed fix:** never use TOTAL rows. The system calculates totals itself from the cleaned weekly rows.

### D4: Nordwell week 47 is missing one day, Sunday 22 Nov (high)
- **Evidence:**

  | Week 47 (16–22 Nov) | Spend | Impressions | Clicks | Orders | New customers | Revenue |
  |---|---|---|---|---|---|---|
  | Weekly row (INT and BRAND) | 5,195.32 | 211,484 | 4,585 | 211 | 167 | 13,616.53 |
  | Daily tab, 7 days | 6,117.14 | 248,616 | 5,314 | 247 | 197 | 15,733.23 |
  | Difference | 921.82 | 37,132 | 729 | 36 | 30 | 2,116.70 |

  The daily total for 22 Nov is exactly 921.82, so the weekly row covers only 16–21 Nov.
- **The balance already uses the full spend:** 39,780.74 − 6,117.14 − 917.57 (fee) = 32,746.03, which is the balance in the sheet. With the weekly spend it would be 33,806.12.
- **The fee was charged on the short spend:** 779.30 instead of 917.57, so it is **under-billed by 138.27**. That also means the balance column deducted a fee that the fee column doesn't show.
- **Impact:** the brand report for week 47 understates spend and results. Internally, fee revenue and profit are understated by $138.27.
- **Proposed fix:** rebuild week 47 from the daily tab. Flag the fee difference for the admin, and mark the week "restated" for the brand.

### D5: Lumera spend stored as text in two rows (medium)
- **Evidence:** `INT - Lumera Skin weekly`, cell G11 (week 41) holds `"$4,450.55"` and cell G13 (week 39) holds `"$4,667.65"`. Both are text, not numbers. In those rows CPM, CPA and CPA (new customers) are blank. The INT TOTAL spend of 44,907.46 skips both cells; the true total is 54,025.66, so $9,118.20 is missing. The BRAND tab has proper numbers in those cells.
- **Impact:** the internal total spend is wrong, and some ratios are missing.
- **Proposed fix:** read currency text as numbers on import, then recalculate.

### D6: Lumera week 45 tracking gap: orders recorded as 0 (high)
- **Evidence:** week 45 (2–8 Nov) has orders = 0, new customers = 0 and revenue = 0 in INT, BRAND and all 14 daily rows. Meta still reported 137 purchases, in line with other full weeks (115–141), and spend was normal (4,555.18). The internal comment says: "Brand moved to a new checkout page this week." The checkout change broke order tracking; sales did not drop to zero.
- **Impact:** a 0 makes Lumera look like it bought nothing for $4,555. It also lowers the total orders and pushes the total CPA up.
- **Proposed fix:** store the orders as **missing**, not 0. Leave the week out of CPA and AOV calculations, and show a **"not tracked"** label on both sides, with Meta purchases as a reference only.

### D7: TOTAL-row ratios are averages of weekly ratios (medium)
- **Evidence:** every TOTAL row's CPM, CTR, CPA, CPA (new customers) and AOV equals the plain average of the weekly values, not total ÷ total. For example:
  - Nordwell INT CPA total: 28.15 (average) vs 71,858.96 ÷ 2,783 = 25.82. Even that is inflated by D1.
  - Lumera BRAND CPA (new customers) total: 53.60 (average) vs 54,025.66 ÷ 932 = 57.97. This one is also distorted by the zero week in D6.
- **Impact:** the totals give the wrong picture. Small, expensive weeks like week 37 (the launch week) get the same weight as full weeks.
- **Proposed fix:** calculate all ratios from summed raw values (weighted). The system stores only raw numbers and calculates every ratio itself.

### D8: Peak & Pine dates are stored as US-format text (low)
- **Evidence:** in `INT - Peak` and `BRAND - Peak`, columns C and D hold text like `"11/30/2026"`. The other tabs use real Excel dates.
- **Impact:** sorting and filtering by date break, and the format is ambiguous (month/day vs day/month).
- **Proposed fix:** convert all dates to one standard format (YYYY-MM-DD) on import.

### D9: Week 49 is a partial week (medium)
- **Evidence:** week 49 runs 30 Nov – 6 Dec, but data ends 2 Dec, which is 3 of 7 days. Spend is about 40% of a normal week (Nordwell 2,485.72 vs ~5,900). "Our costs" looks like a full-week figure (Nordwell 394, Lumera 516), so profit shows as negative (Nordwell −21.14, Lumera −226.96).
- **Impact:** comparing week 49 with full weeks makes it look like a collapse. Profit for the week is misleading.
- **Proposed fix:** label it **"week to date (3 of 7 days)"**. Base status and trends on the last full week (week 48) and on the daily pace. Flag the costs question for the admin.

### D10: Peak & Pine is running on credit (business/high)
- **Evidence:** the Peak balance is −861.42 after week 48 and −4,477.00 after week 49. The Brands tab note says a top-up was requested on 12 Nov with no answer yet, and also: "Do not mention to the brand that we keep spending on credit." The week 48 internal comment reads "Still no top-up. Budget raised again as planned."
- **Impact:** financial exposure. The brand's own tab already shows the negative balance.
- **Proposed fix (decided):** show every brand its true balance. The admin gets a clear alert with the internal note next to it, plus the option to hide a section temporarily, with a reason, a log and a 7-day expiry (built last).

### D11: Internal-only information sits next to brand data (security)
- **Evidence:** the `Brands` tab has management fee %, account manager, payment terms and **internal notes** (for example "Slow to pay", "Thin margin for us", "Do not mention to the brand…"). The INT tabs have **Our costs, Our profit and Internal comment**.
- **Impact:** with copy-paste spreadsheet reporting, one wrong column or tab sends this to a brand.
- **Proposed fix:** the brand view is built on the server from an explicit list of allowed fields. Internal fields are never sent to a brand, and tests prove it.

### D12: Meta purchases lower than orders on some days (low, no fix)
- **Evidence:** Nordwell on 30 Nov (UGC: 22 purchases vs 23 orders), 13 Nov and 11 Nov (Retargeting: 6 vs 7); Lumera on 28 Nov and 13 Nov (Broad: 7 vs 8, 8 vs 9).
- **Impact:** none. Meta purchases come from Meta's attribution and orders come from the brand's store, so small differences are normal.
- **Proposed fix:** keep as is and explain the difference in a tooltip.

### D13: No daily campaign data for Peak & Pine (gap)
- **Evidence:** there are daily tabs only for Nordwell and Lumera.
- **Impact:** Peak has no campaign breakdown, and week 47/49-style checks can't be run for it.
- **Proposed fix:** show "no campaign breakdown available" and list it as a next step: pull daily data from the Meta API.

### D14: Floating-point noise (cosmetic)
- **Evidence:** for example, 77.29000000000001 and 9851.309999999999.
- **Proposed fix:** round money to 2 decimals on display.

### D15: Tab names use short brand names (low, found during import)
- **Evidence:** the tabs are named `INT - Lumera weekly` and `INT - Peak weekly`, but the Brands tab says "Lumera Skin" and "Peak & Pine Coffee".
- **Impact:** a lookup by exact name fails. With more brands, two brands could start with the same word.
- **Fix:** match the tab name to the Brands tab by exact name first, then by prefix. If the match is ambiguous, the import stops with an error.

---

## Checked and found consistent
- Balance roll-forward holds for every week of every brand except Nordwell week 44 (row 9, the duplicate) and week 47 (D4). The only other differences are ±0.01 rounding.
- The management fee is exactly 15.00% of spend on every row.
- Row-level CPM, CTR, CPA, CPA (new customers) and AOV match their raw values (where the cells are present).
- Our profit = management fee − our costs on every row.
- Daily sums match weekly rows for every week from 44 to 49 except Nordwell week 47.
- There are no duplicate date + campaign rows in the daily tabs.
- BRAND tabs equal INT tabs (columns A–S), apart from D2 (Nordwell week 44) and D5 (Lumera, where the brand tab has the correct numbers).

## Business findings (not data errors, but they belong on the admin screen)
- **Peak & Pine:** CPA (new customers) was $64.17 in week 48 against a $40 target, and has been above target every week since week 39 while the budget keeps going up. On top of that, the balance is negative and the top-up request is unanswered. Management's goal of scaling this account conflicts with both the target and the credit risk.
- **Lumera:** the balance of $2,370 covers about 3 days at the current pace (~$745/day including fee). The account is noted as "slow to pay". CPA (new customers) was $56.05 in week 48, just above the $55 target, and the margin is thin.
- **Nordwell:** CPA (new customers) is about $31–34 against a $45 target, with $23k in balance, so there is room to propose a bigger budget (the note says nobody has asked yet). Within the account, Prospecting | Video costs about $86 per new customer and UGC about $24, so the budget should shift toward UGC.
