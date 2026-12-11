# WooCommerce QA pilot (sample)

[![E2E (full suite)](https://github.com/Open83/woocommerce-pilot-qa/actions/workflows/e2e.yml/badge.svg)](https://github.com/Open83/woocommerce-pilot-qa/actions/workflows/e2e.yml)
[![Cross-browser and mobile](https://github.com/Open83/woocommerce-pilot-qa/actions/workflows/cross-browser.yml/badge.svg)](https://github.com/Open83/woocommerce-pilot-qa/actions/workflows/cross-browser.yml)

CI runs on every push and pull request, and every Monday (06:00 UTC), with retries 0, against a store booted from scratch on each run.

A **sample client pilot**: 19 Playwright end-to-end scenarios (plus one smoke test) for a WooCommerce store, built the way a fixed-scope automation pilot would be for a paying client. The store, data and "client" are fictional; this is not client work.

**What the suite proves:** on a freshly built WooCommerce 11.3.1 store, a customer can find a product, put it in the cart, apply or be refused a coupon, check out as a guest or as a logged-in customer with Cash on Delivery, and be charged the right amount. After each purchase the suite reads the result back by a different route (the WooCommerce REST API, My Account, or wp-admin) to confirm the order, its status and total, and the stock level are correct. Scope, data and assumptions are written up in [docs/SCOPE.md](docs/SCOPE.md).

The store is built from scratch on every run inside [WordPress Playground](https://developer.wordpress.org/playground/) (no Docker, no MySQL server, no hosting account), following WordPress's guide [E2E Testing with Playwright and WordPress Playground](https://developer.wordpress.org/playground/handbook/guides/e2e-testing-with-playwright/).

## At a glance

| | |
|---|---|
| Scenarios | 19 (14 P1, 5 P2) plus 1 smoke test = 20 test definitions |
| Stack | Playwright Test, TypeScript, Chromium, one worker |
| Store | WordPress 7.1.5, WooCommerce 11.3.1, PHP 8.3, SQLite, INR, Cash on Delivery |
| CI | GitHub Actions: a fresh store on every run, retries 0 |
| Recorded CI runs | [4 runs](#ci-results) on 1 December 2026: 120 test executions, 120 passed, 0 failed; retries 0 |

## What is covered

| Area | Scenario IDs | What is checked |
|---|---|---|
| Catalogue and pricing | SHP-01, SHP-02, PDP-01, PRC-01 | Shop listing and prices, search, product page, sale price shown struck through and charged in the cart |
| Cart | CRT-01, CRT-02, CRT-03 | Add, change quantity, remove; line totals and subtotal |
| Stock rules | STK-01, STK-02, STK-03 | Out-of-stock product cannot be bought (page and direct server request); quantity above stock refused; stock goes down by the quantity bought |
| Coupons | CPN-01, CPN-02, CPN-03 | Valid 10% coupon; unknown code rejected; expired coupon rejected |
| Totals | TOT-01 | Subtotal, discount, shipping and total agree in the cart, at checkout, on the confirmation page and in the stored order |
| Checkout | CHK-01, CHK-02, CHK-03 | Empty form refused and no order created; guest checkout; logged-in checkout with saved details |
| After the order | ACC-01, ADM-01 | Order shown in the customer's My Account and in wp-admin with the right status and total |

Each scenario's steps and expected result are in [docs/SCOPE.md §7](docs/SCOPE.md). The test titles carry the same IDs.

## Run it locally

```bash
npm ci
npx playwright install chromium
```

**Let the tests boot their own store (what CI does).** The boot took 144 to 185 s on the development machine (a dual-core laptop).

```bash
npm test                                         # everything
npx playwright test tests/e2e/cart.spec.ts       # one file
npx playwright test -g "CHK-02"                  # one scenario, by ID
```

**Or start the store once and re-run tests against it (fast local loop).**

```bash
npm run store                                    # terminal 1; wait for "READY http://127.0.0.1:9400"
BASE_URL=http://127.0.0.1:9400 npx playwright test -g "CHK-02"     # terminal 2 (Git Bash / macOS / Linux)
$env:BASE_URL = "http://127.0.0.1:9400"; npx playwright test       # Windows PowerShell
```

If `BASE_URL` is set no store is booted. The store's data lives only for that boot; restart it for a clean one. Admin login: `admin` / `password`. These, and the test customer's password in `blueprint/data.ts`, are default credentials for a disposable local Playground store. They are not secrets and protect nothing.

## How CI works

[`.github/workflows/e2e.yml`](.github/workflows/e2e.yml) runs on every push and pull request, and can be started by hand with an optional `repeat_each` input (default 1) that runs every test that many times.

- **Fresh store per run.** `BASE_URL` is never set in CI, so global setup boots a new Playground store from the Blueprint, seeds it, runs the tests and shuts it down.
- **Retries 0.** A failure is reported, not retried away.
- **Timeouts** switch on `CI`: 120 s per test and 30 s per assertion in CI; 300 s and 120 s locally, because PHP runs as WebAssembly and the development machine is slow. CI was about 5x faster, measured on run 46607455020. No test overrides the limits.
- **Zero-assertion guard.** A custom reporter ([reporters/zero-assertions.ts](reporters/zero-assertions.ts)) fails the run if any test passes without making a single assertion.
- **Reports.** The HTML report is uploaded on every run; traces and screenshots are uploaded when a test fails. The job summary shows the wall time and `repeat_each`.
- **Diagnostics are off in CI.** `PILOT_DEBUG` is never set there (see below).

## CI results

| Run ID | Date | Commit | Trigger | repeat_each | Passed / total | Suite wall time | Slowest test | Zero-assertion check |
|---|---|---|---|---|---|---|---|---|
| 46607455020 | 1 December 2026 | `c2ec87f` | push | 1 (before the input existed) | 20 / 20 | 6 m 22 s | TOT-01, 39.3 s | 20 checked, clean |
| 46612741146 | 1 December 2026 | `b1efc92` | push | 1 | 20 / 20 | 6 m 08 s | TOT-01, 39.4 s | 20 checked, clean |
| 46622672470 | 1 December 2026 | `2eec6ee` | push | 1 | 20 / 20 | 5 m 38 s | TOT-01, 35.8 s | 20 checked, clean |
| 46624806768 | 1 December 2026 | `2eec6ee` | manual (workflow_dispatch) | 3 | 60 / 60 | 20 m 13 s | TOT-01, 44.5 s | 60 checked, clean |

Suite wall time is the "Run full suite" step, which includes booting the store. Dates are the runs' creation dates (UTC). Retries were 0 in every run.

- **No failures and no flakes seen:** 120 test executions (20 + 20 + 20 + 60), 120 passed. That is a small sample: it shows no flake in these runs, not that none exists.
- **Tests did not change between these commits.** The last commit that changed a test file is `83db4c1`.
- **TOT-01 was the slowest test in all four runs.** The slowest test in any run took 44.5 s (the `repeat_each=3` run), about 37% of the 120 s limit; in the three normal runs it was 39.4 s or less, about 33%.
- **Run 46607455020** (the first) had these five slowest tests: TOT-01 39.3 s, ADM-01 28.3 s, CHK-03 24.7 s, STK-03 23.5 s and CRT-03 23.1 s. The whole job took 6 m 53 s.

## Cross-browser and mobile run

A second, separate workflow, [`.github/workflows/cross-browser.yml`](.github/workflows/cross-browser.yml), runs the same 20 tests, unchanged, on five profiles from [`playwright.cross-browser.config.ts`](playwright.cross-browser.config.ts): Chromium, Firefox, WebKit (the engine Safari uses), Pixel 7 emulation and iPhone 14 emulation. It runs on push, pull request, by hand, and every Monday (07:00 UTC), with retries 0. It is additive: the main suite, its workflow and the stability record above are not touched by it.

| Run ID | Date | Commit | Profiles | Passed / total | Wall time |
|---|---|---|---|---|---|
| 48552669242 | 10 December 2026 | `23ecd44` | 5 | 98 / 100 | 35.1 min (Playwright run time) |
| 48561259718 | 10 December 2026 | `9ba0488` | 5 | 100 / 100 | 24.1 min (Playwright run time) |

**Update, 10 December 2026:** the first run failed 2 of 100: ACC-01 on Pixel 7 and iPhone 14. The cause was in the test, not the store. The mobile layout hides the order-number link (`#N`, named "View order number N") from the My Account orders table and leaves only the View button (named "View order N"), so the locator found no row. ACC-01 now uses the View button, which exists on both layouts. A first attempt that matched both names failed the desktop run in the main suite (two links matched), so it was replaced, not kept. After the fix the main suite passed and the cross-browser run passed 100 / 100. That is one passing run, not a stability record.

- **Emulation is not real devices.** The two mobile profiles are desktop browsers with a phone's viewport, touch and user agent. They do not exercise real Safari on iOS or Chrome on Android, real touch hardware, or real network and memory limits. Real devices need a device cloud such as BrowserStack.
- **One store, five passes.** The store boots once and the profiles run one after another, so the 100 results are not independent stores.
- **The stability record above is about the main suite only:** 120 executions, Chromium, before ACC-01 was changed.

## Proof of failure

In three experiments the store was deliberately broken and the unchanged tests were run. Each fault was caught by the scenarios it was expected to break, none slipped through, and the same tests passed again on a store with no fault:

| Fault | Caught by | Failure |
|---|---|---|
| Product page shows the sale price ₹100 too high | PRC-01 | expected ₹499.00, received ₹599.00 |
| Percentage coupons give half the discount | CPN-01, TOT-01 | expected -₹159.80, received -₹79.90; expected -₹89.70, received -₹44.85 |
| Orders no longer reduce stock | STK-03 | expected stock 3, received 5 |

Only these four tests were checked this way; the other 15 scenarios have no fault run. The faults are test-only (`PILOT_FAULT`, off by default, refused in CI). Details, error excerpts and limits: [docs/PROOF-OF-FAILURE.md](docs/PROOF-OF-FAILURE.md).

## Limitations

- **A disposable Playground store on SQLite, not production and not MySQL.** MySQL-specific behaviour (queries, collation, locking, migrations) is not covered, and timings say nothing about a real host.
- **wp-admin Orders list logs a SQLite error.** SQLite cannot run one query in that page's month-filter dropdown (a parenthesised `UNION ALL`). The page still renders and ADM-01 passes. This is an environment limitation, not a WooCommerce product defect.
- **CHK-02: a WordPress "critical error" was observed during Stage 2 development and has not been reproduced since.** Apart from one failure caused by the first version of the `PILOT_DEBUG` switch rather than by the store, CHK-02 has passed in every later recorded run, locally and in CI. The cause is unknown. `PILOT_DEBUG=1` (off by default, never set in CI) writes PHP errors and fatals to `/wp-content/uploads/pilot-debug.log` so the next occurrence can be diagnosed; it was checked against a deliberate fatal.
- **No email, no scheduled jobs.** `wp_mail()` returns `false` in Playground, and WP-Cron is turned off by a test-only plugin because background requests starved the browser's requests (checkout took more than two minutes with it on).
- **Tax is off, currency is INR.** GST is out of scope.
- Chromium only. Cash on Delivery only (no real payment gateway). Block checkout only.
- **Faults were checked on 4 of the 19 scenarios only** (see above). The written results are in [docs/CASE_STUDY.md](docs/CASE_STUDY.md).

The full out-of-scope list is in [docs/SCOPE.md §3](docs/SCOPE.md).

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

## What is in the repo

| Path | Purpose |
|---|---|
| `blueprint/index.ts` | Pinned versions and the Playground Blueprint |
| `blueprint/data.ts` | Single source of truth for test data (products, prices, coupons, customer). Used by the seed and by the tests |
| `blueprint/seed.php` | Creates the store settings, products, coupons, customer, shipping and Cash on Delivery |
| `blueprint/pilot-env.php` | Test-only plugin: turns off WP-Cron and Action Scheduler loopback requests. With `PILOT_DEBUG=1` it also logs PHP errors; off by default |
| `tests/e2e/` | The scenarios, one file per area, plus the smoke test |
| `tests/pages/`, `tests/support/` | Page objects (cart, checkout), REST client for setup and read-backs, helpers |
| `tests/global-setup.ts`, `tests/fixtures.ts` | Boot or reuse a store; the `wc` REST fixture |
| `blueprint/pilot-faults.php` | Test-only fault injection for the proof of failure; written into the store only when `PILOT_FAULT` is set, never in CI |
| `reporters/zero-assertions.ts` | The zero-assertion guard |
| `.github/workflows/e2e.yml` | The CI workflow |
| `docs/` | [SCOPE.md](docs/SCOPE.md), [CASE_STUDY.md](docs/CASE_STUDY.md), [PROOF-OF-FAILURE.md](docs/PROOF-OF-FAILURE.md), [STAGE-LOG.md](docs/STAGE-LOG.md) (working notes and timings) |
