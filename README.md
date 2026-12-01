# WooCommerce QA pilot (sample)

A **sample client pilot**: Playwright end-to-end tests for a WooCommerce store, built and delivered the way a fixed-scope automation pilot would be for a paying client. The store, data and "client" are fictional; this is not client work.

The store is built from scratch on every run inside [WordPress Playground](https://developer.wordpress.org/playground/) (no Docker, no MySQL server, no hosting account), following WordPress's guide [E2E Testing with Playwright and WordPress Playground](https://developer.wordpress.org/playground/handbook/guides/e2e-testing-with-playwright/).

> **Status: work in progress.** The scope ([docs/SCOPE.md](docs/SCOPE.md)) and all 19 scenarios are built. Proof-of-failure notes and the results report come in later stages.

## Pinned versions

| Component | Version |
|---|---|
| PHP | 8.3 |
| WordPress | 7.1.5 |
| WooCommerce | 11.3.1 |
| `@wp-playground/cli` | 3.1.67 |
| `@playwright/test` | 1.65.1 |
| Node.js | Tested on Node 22 (CI) and Node 24 (local); the Playground CLI requires 20.18+. |
| Database | SQLite (Playground default), not MySQL |

PHP, WordPress and WooCommerce are pinned in [blueprint/index.ts](blueprint/index.ts); the npm packages are pinned to exact versions in `package.json` and `package-lock.json`.

## Run it locally

```bash
npm ci
npx playwright install chromium
```

### Option A: let the tests boot their own store (what CI does)

```bash
npm run test:smoke      # only the smoke test
npm test                # everything (all 19 scenarios)
npx playwright test tests/e2e/cart.spec.ts      # one file
npx playwright test -g "CHK-02"                # one scenario, by ID
```

Global setup boots a fresh store, runs the tests, then shuts it down. **The boot takes about three minutes** on the development machine (a dual-core laptop), so this is slow for day-to-day work.

### Option B: start the store once, re-run tests against it (fast local loop)

Terminal 1:

```bash
npm run store           # wait for the line "READY http://127.0.0.1:9400"
```

Terminal 2 (set `BASE_URL`, then run tests as normal):

```bash
# macOS / Linux / Git Bash
BASE_URL=http://127.0.0.1:9400 npm test

# Windows PowerShell
$env:BASE_URL = "http://127.0.0.1:9400"; npm test
```

If `BASE_URL` is set, no store is booted and the tests use yours. Stop the store with Ctrl+C. Data is in memory and lives only for that boot: restart the store for a clean one. The admin login is `admin` / `password`.

CI never sets `BASE_URL`, so CI always tests a freshly booted store.

## What is in the repo

| Path | Purpose |
|---|---|
| `blueprint/index.ts` | Pinned versions and the Playground Blueprint |
| `blueprint/data.ts` | Single source of truth for test data (products, prices, coupons, customer). Used by the seed and by the tests |
| `blueprint/seed.php` | Creates the store settings, products, coupons, customer, shipping and Cash on Delivery |
| `blueprint/pilot-env.php` | Test-only plugin: turns off WP-Cron and Action Scheduler loopback requests (see limitations). With `PILOT_DEBUG=1` it also logs PHP errors to `/wp-content/uploads/pilot-debug.log`; off by default |
| `tests/` | Playwright tests, `global-setup.ts` (boot or reuse a store), `fixtures.ts`, `support/` helpers |
| `.github/workflows/e2e.yml` | Boots the store and runs the full suite; uploads the HTML report (always) and traces (on failure); job summary shows wall time |
| `docs/SCOPE.md` | Client-style scope, environment, data and the risk-based scenario list |

## Limitations (so far)

- **SQLite, not MySQL.** MySQL-specific behaviour is not covered.
- **No email, no scheduled jobs.** `wp_mail()` returns `false` in Playground, and WP-Cron is turned off in this environment: with it on, background loopback requests starved the browser's requests and checkout took more than two minutes.
- **Tax is off, currency is INR.** GST is out of scope.
- **Slow environment.** PHP runs as WebAssembly. Single page requests took roughly 5 to 15 seconds on the development machine, so local timeouts are high (300 s per test, 120 s per assertion). CI uses the WordPress guide's 120 s / 30 s and everything runs with one worker against one shared store.
- Chromium only. Cash on Delivery only (no real payment gateway).

Full list: [docs/SCOPE.md §3](docs/SCOPE.md).
