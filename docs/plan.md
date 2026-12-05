# AffsMedia home assignment: plan

## Context
AffsMedia runs Meta campaigns for 3 brands (Nordwell, Lumera Skin, Peak & Pine Coffee) and reports to them from hand-built spreadsheets (`weekly-and-daily-reports.xlsx`, 9 tabs, all static values, no formulas). We replace them with a web tool that has:
1. **Admin interface**: in one minute, how each brand is doing and what needs attention today (today = Thu 3 Dec 2026, data through Wed 2 Dec).
2. **Brand interface**: each brand sees only its own data and only brand-appropriate fields.

Deliverables: public link, 3–5 min video, one-page write-up (found / did / next), full AI transcript. Core budget is about 3–4 hours. Git history should show each step.

### Decisions already made (by you)
- Stack: **Next.js (App Router, TypeScript) on Vercel**, repo on GitHub (private by default; reviewers can be added).
- Balance: **show the true balance to every brand**. Admin sees a clear alert with internal notes next to it. As the **last build stage**, admin can temporarily hide sections from one brand: reason required, audit log (who/what/when), auto-expiry after 7 days, hidden data never leaves the server, with a test.
- Restated weeks: brand sees **corrected numbers with a "restated" note**.
- Lumera week 45: orders/revenue are **"not tracked"** (missing, not zero), left out of CPA/AOV, labelled on both sides; Meta purchases shown for reference.

---

## Step 1: Data issues (list only, no fixes yet)
Output: `docs/data-issues.md`, first commit after the plan. Each entry has its ID, evidence (tab/cell), impact, and proposed fix. Checked so far by recomputing every row, as follows.

| # | Issue | Evidence | Proposed fix |
|---|---|---|---|
| D1 | **Duplicate week 44 in Nordwell INT**, two versions with different conversions | `INT - Nordwell` rows 8 & 9: same spend 5,970.59, but purchases 270 vs 262, orders 244 vs 233, new cust 198 vs 189, revenue 15,003.25 vs 14,328.10 | Keep row 8: it matches the daily tab exactly (sum of 21 daily rows). Drop row 9. |
| D2 | **Nordwell brand tab shows the wrong week-44 version** | `BRAND - Nordwell` row 8 = the 233/189/14,328.10 version | Use the corrected version and mark it "restated" for the brand. |
| D3 | **Nordwell INT TOTAL double-counts week 44** | INT total spend 71,858.96 vs brand 65,888.37 (difference = 5,970.59); also impressions, fee, costs, profit | Recompute totals in code, never trust TOTAL rows. |
| D4 | **Nordwell week 47 is missing Sunday 22 Nov** | Weekly spend 5,195.32 vs daily sum 6,117.14; missing 921.82 = exactly the 22 Nov daily total. Impressions, clicks, orders (211 vs 247), new cust (167 vs 197) and revenue are all short. The balance column already deducted the full amount: 39,780.74 − 6,117.14 × 1.15 = 32,746.03 ✓, but fee was billed on the short spend (779.30 vs 917.57) | Rebuild week 47 from daily. Fee becomes 917.57 (+138.27), flagged for admin as under-billed. Brand sees "restated". |
| D5 | **Lumera spend stored as text** | `INT - Lumera` G11 "$4,450.55", G13 "$4,667.65" (text with $ and comma). CPM/CPA/CPA-nc cells blank in those rows; INT TOTAL spend 44,907.46 skips them (true 54,025.66) | Parse currency strings to numbers on import; recompute ratios. |
| D6 | **Lumera week 45 tracking gap** | Orders/new cust/revenue = 0 in weekly and in all 14 daily rows 2–8 Nov, but Meta purchases = 137. Comment: "Brand moved to a new checkout page this week." | Store as `null` with `tracking_gap` flag; leave it out of CPA/AOV and the totals' denominators; show a label. |
| D7 | **TOTAL-row ratios are simple averages of weekly ratios, not weighted** | e.g. Nordwell CPA total 28.15 = mean of weekly CPAs; true spend ÷ orders = 25.82. Lumera brand CPA total 40.93 vs true 44.14 (and includes the zero week) | Compute all ratios from summed raw values. |
| D8 | **Peak dates stored as US text** | `INT/BRAND - Peak` C/D columns are "11/30/2026" strings; other tabs use Excel date serials | Normalise all dates to ISO on import. |
| D9 | **Week 49 is a partial week** | Dates 30 Nov–6 Dec, but data only to 2 Dec (3 of 7 days; daily tabs confirm). "Our costs" looks like a full-week figure, so profit shows negative (Nordwell −21.14, Lumera −226.96) | Label "week to date (3/7 days)"; don't compare with full weeks; status uses last full week (wk 48) and daily pace. |
| D10 | **Negative balance (spending on credit)** | Peak balance −861.42 (wk 48), −4,477.00 (wk 49). Brands note: top-up asked 12 Nov, no answer; "Do not mention to the brand…" | Show true balance (decision above); admin alert with internal note. |
| D11 | **Internal-only fields live next to brand data** | `Brands` tab: Management fee %, Account manager, Payment terms, Internal notes. INT tabs: Our costs, Our profit, Internal comment | Brand view built from an explicit allow-list (see security). |
| D12 | **Meta purchases < Orders on some days** | Nordwell 30 Nov UGC (22 vs 23), 13 Nov & 11 Nov Retargeting (6 vs 7); Lumera 28 Nov & 13 Nov Broad | Low-severity: different attribution sources. Keep, explain in tooltip; no fix. |
| D13 | **No daily data for Peak & Pine** | Only 2 daily tabs | Show "no campaign breakdown" for Peak; list as a "next" item. |
| D14 | Floating-point noise | e.g. 77.29000000000001, 9851.309999999999 | Round money to 2 dp on display. |

Verified consistent (no issue): balance roll-forward (prev + top-up − spend − fee) everywhere except D4 (±0.01 rounding); fee = 15.00% of spend every row; CPM/CTR/CPA/AOV per row; profit = fee − costs; daily = weekly for all other weeks 44–49; no duplicate date+campaign rows. Full pass during Step 1 also re-checks the BRAND tabs against INT row by row.

**Business findings (for the admin "attention" list and the one-pager)**
- **Peak & Pine**: CPA (new cust) $64.17 in wk 48 vs $40 target, above target every week since wk 39 and rising while budget is raised; balance −$4,477; top-up request unanswered since 12 Nov. Management wants to scale it, which conflicts with both the target and the credit exposure.
- **Lumera**: balance $2,370 ≈ 3 days at current pace (~$745/day incl. fee); "slow to pay"; CPA (new cust) $56.05 in wk 48, just over the $55 target; thin margin.
- **Nordwell**: CPA (new cust) ~$31–34 vs $45 target, $23k balance. Room to ask for more budget (note: nobody has asked). Inside it: Prospecting | Video ≈ $86 per new customer vs UGC ≈ $24 → recommend moving budget.

Git: `docs: data issues found (no fixes)`.

## Design rule: any number of brands
Nothing in code is written per brand. The brand list comes from data; pages, rules, alerts and tests loop over every brand.
- Import finds brand tabs by their name pattern (`INT - X weekly`, `BRAND - X weekly`, `Daily - X`), so a 4th brand's tabs are picked up automatically. A brand with no daily tab works (like Peak).
- Each brand gets a stable id (slug, e.g. `peak-and-pine`) and its own target, fee % and notes, all from the Brands tab. Fee is per brand, not a fixed 15%.
- Brand passwords: one entry per brand in a single `BRAND_PASSWORD_HASHES` setting (brand id → hash), so adding a brand means adding one entry, not new code.
- Security tests are generated for every brand pair (each brand vs each other brand), so they grow with the list.
- Adding a brand today: add its tabs/row to the spreadsheet, run import, add its password entry. Next step (in the one-pager): an admin "Add brand" screen backed by a database.

## Step 2: Data pipeline (fixes as separate, visible commits)
- `scripts/etl/import.ts` (Node + `exceljs`, same language as the app; Python is optional, not required): reads the xlsx **as-is** into `data/raw/*.json`. Commit 1 = faithful import, no fixes.
- `scripts/etl/clean.ts`: applies fixes D1–D9 one at a time. Each fix writes an entry to `data/corrections.json` (issue id, field, before, after, reason). **One commit per fix** so you can follow the changes.
- Model stores **additive facts only** (spend, impressions, clicks, purchases, orders, new customers, revenue, top-up, costs). Ratios, fee and balance are computed in `src/lib/metrics.ts`, so the D3/D7 kinds of error can't happen again.
- `scripts/etl/validate.ts`: re-runs all checks against the clean data (balance roll-forward, daily = weekly, fee = 15%); fails loudly. Run in tests.
- Output `data/clean/brands.json`, `weekly.json`, `daily.json`, read only by server modules (`import 'server-only'`), never under `public/`.

## Step 3: Build the tool
**Auth and security (server-side)**
- Login page: choose Admin or Brand + password. Passwords stored only as **scrypt hashes in Vercel env vars** (`ADMIN_PASSWORD_HASH`, and `BRAND_PASSWORD_HASHES` as a brand-id → hash map); a `scripts/hash-password.ts` helper. Plain passwords are never in the repo; local values in `.env.local` (git-ignored), and `.env.example` lists the names.
- Session = signed JWT (`jose`, secret in env) in an **httpOnly, Secure, SameSite=Lax cookie**: `{role, brandId}`. Constant-time compare, basic login rate limit, logout.
- **Brand identity comes only from the session, never from the URL or query.** Brand routes are `/brand` and `/api/brand/report`; no brand id in the path. `/admin/*` and `/api/admin/*` require `role=admin` (middleware + check again in each handler).
- Two view builders: `toAdminView()` and `toBrandView()`. The brand one uses an **explicit allow-list** of fields (no spread/omit), so a new internal column can't leak by accident. Brand pages pass only that DTO to client components, so the RSC payload holds nothing else.

**Admin interface** (`/admin`)
- "Today" header: as of Thu 3 Dec 2026, data through 2 Dec.
- One card per brand with traffic-light status: CPA (new cust) vs target (last full week + 4-week trend), balance and **runway in days**, spend pace, fee/profit, open data flags.
- "Needs attention today" list, generated by rules (low runway, negative balance, CPA over target N weeks, tracking gap, restated weeks, under-billed fee), with the internal note next to each.
- Brand detail page `/admin/brands/[id]`: weekly table (all fields, incl. costs, profit, internal comment), small trend chart (spend vs CPA vs target), campaign breakdown from daily, and the corrections log for that brand.

**Brand interface** (`/brand`)
- KPI tiles: balance, spend this month, new customers, CPA (new cust) vs their target, plus a weekly table (spend, impressions, clicks, CPM, CTR, purchases, orders, new cust, revenue, CPA, AOV, fee, top-ups, balance), campaign breakdown (Nordwell and Lumera), and labels for "restated", "not tracked" and "week to date".
- Never sent: our costs, our profit, internal comments/notes, account-manager notes, payment-terms notes, other brands.

## Step 4: Tests and checks (Vitest + Playwright)
- Unit: metrics (weighted ratios, balance roll-forward, runway); ETL fixes produce the expected corrected values (e.g. Nordwell wk 47 spend 6,117.14, fee 917.57).
- **Security (the core of this step)**, run against a real `next start` build:
  - Each brand session: `/api/brand/report` returns only its own brandId; adding `?brand=peak`, `/api/brand/report/peak`, or a body param changes nothing.
  - Brand session → every `/admin/*` page and `/api/admin/*` endpoint gives 403/redirect.
  - No session, expired, or tampered/unsigned JWT (e.g. edited `brandId` or `role`) → 401.
  - Response **and full HTML/RSC payload** for each brand contain none of the forbidden keys (`ourCosts`, `ourProfit`, `internalComment`, `internalNotes`, `paymentTerms`) and none of the other brands' names or internal note text.
  - Brand DTO keys ⊆ allow-list (snapshot test).
  - Data files are not reachable by URL (`/data/clean/weekly.json` → 404).
- Manual walk-through in the browser pane: admin and all 3 brands.

## Step 5: Deploy
GitHub repo → Vercel project, env vars set in the Vercel dashboard (you do this part; I'll give exact names and generate hashes locally). Smoke-test the live URL with the same security suite pointed at production.

## Step 6 (last): Temporary hide sections (your design)
- Admin, on a brand's detail page, can hide chosen sections (e.g. balance, top-ups) from that brand: **reason required**, admin name required (one shared admin password, so we record a name entered with the action), **auto-expires after 7 days**, can be removed early.
- Audit log: who, what section, reason, created, expires, removed-by. Shown on the admin page.
- Enforced in `toBrandView()` on the server: hidden fields are removed before rendering, never sent. Brand sees a neutral "currently unavailable" placeholder.
- Storage: Vercel's file system is read-only, so we use **Upstash Redis (free, via the Vercel Marketplace)**, with an in-memory store for local runs and tests.
- Tests: hidden section absent from API and HTML; visible again after expiry (fake clock); reason missing → rejected; brand session can't call the hide endpoint.

## Step 7: Submission material
- `docs/one-pager.md`: what we found (D1–D14 and the business findings), what we did, what we'd build next (Meta/Google Ads API ingestion instead of spreadsheets, daily data for Peak, alerts by email/Slack, per-user admin accounts, invoicing from the fee ledger).
- Video outline (3–5 min) in `docs/video-script.md`.
- Transcript: export of this session at the end.

## Git workflow
Small commits per step on `main` with clear messages (`docs:`, `feat(etl):`, `fix(data): D4 …`, `feat(auth):`, `test(security):`), and a tag per milestone (`v0-data-issues`, `v1-core`, `v2-hide`). The original files stay untouched in the first commit.

## Verification (end to end)
1. `npm run etl && npm run validate`: all checks pass; `corrections.json` lists every change.
2. `npm test` (unit + security against a local production build): all green.
3. In the browser: log in as admin; the attention list shows Peak (CPA, credit), Lumera (runway), Nordwell (opportunity, Video CPA), plus data flags. Log in as each brand and check own data only, restated/not-tracked labels, no internal fields.
4. Re-run the security suite against the live Vercel URL.
5. Step 6: hide Peak's balance with a reason, confirm the brand doesn't get it (API + HTML), check the log, then advance the clock 7 days and confirm it's back.

## What I need from you along the way
- GitHub and Vercel accounts (free), and later an Upstash Redis via Vercel for Step 6.
- Choose the passwords (or let me generate them; they'd go only into `.env.local` and Vercel, never chat or git).
