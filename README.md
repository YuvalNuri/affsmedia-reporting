# Meta Ads reporting: admin and brand portal

Replaces the hand-built reporting spreadsheets with a web app that has two parts:

- **Admin** (`/admin`): a morning overview of every brand: status, "needs attention today", internal notes, full internal weekly data, campaign breakdown and a log of every data correction.
- **Brand portal** (`/brand`): each brand sees only its own report, with no internal fields.

## How it's built

| Part | Where |
|---|---|
| Data import, as-is | `scripts/etl/import.ts` → `data/raw/` |
| Data fixes, one file per issue | `scripts/etl/fixes/` → `data/clean/`, every change logged in `data/clean/corrections.json` |
| Data checks | `scripts/etl/validate.ts` |
| Calculations (weighted ratios, balance, runway, status) | `src/lib/metrics.ts` |
| "Needs attention" rules | `src/lib/attention.ts` |
| What each screen receives (brand allow-list) | `src/lib/views.ts`, `src/lib/view-types.ts` |
| Login, sessions, access checks | `src/lib/auth/`, `src/lib/dal.ts`, `src/proxy.ts` |

The data issues found, and how each was handled, are in [docs/data-issues.md](docs/data-issues.md).

## Hiding a section from a brand

On a brand's admin page, "Hide from the brand" lets the admin hide one section (balance and top-ups, campaign breakdown, or the weekly report) for up to 7 days:

- a reason and the admin's name are required, and every hide is kept in a log (who, what, why, when, who ended it)
- it ends by itself after 7 days, or earlier with "Show it again now"
- the hidden values are removed on the server (`toBrandView` in `src/lib/views.ts`), so they never reach the brand's browser; the brand sees "temporarily unavailable"
- rules: `src/lib/hides/rules.ts`; storage: `src/lib/hides/store.ts` (Upstash Redis online, memory on this computer)

## Run it locally

```
npm install
npx tsx scripts/setup-local-env.ts   # creates .env.local + local-passwords.txt (both git-ignored)
npm run build && npm start           # http://localhost:3000
```

## Tests

```
npm test                 # data pipeline, allow-list, calculations
npm run build && npm run test:security   # starts the real app and tries to break in (also tests hiding)
```

The security tests log in as each brand and try to reach other brands' data (URL, query, path, body), admin pages and APIs, forged or edited cookies, and they scan the API JSON, page HTML and React data stream for internal fields and text.

## Adding a brand

1. Add its row to the Brands tab and its `INT - <name> weekly` / `BRAND - <name> weekly` (and optional `Daily - <name>`) tabs.
2. `npm run etl && npm run validate`
3. Add one entry to `BRAND_PASSWORD_HASHES` (`npx tsx scripts/hash-password.ts "<password>"`).

No code changes are needed.
