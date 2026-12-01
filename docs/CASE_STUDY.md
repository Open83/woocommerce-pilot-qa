# Case study: a Playwright pilot for a WooCommerce store

> **Draft for the author's website.** Every number below comes from this repository, a recorded local test run, or a recorded GitHub Actions run. Where something is not known, it says so. This is a sample pilot; the store, data and "client" are fictional.

## Context

A fixed-scope automation pilot, built the way it would be for a paying client: agree a short scope, build the tests, run them on every code change, and report honestly, including what was not tested. The aim is one outcome that matters most for a shop: **a customer can buy a product, is charged the right amount, and the shop's records (order, status, stock) end up correct.**

The system under test is WooCommerce 11.3.1 on WordPress 7.1.5 (PHP 8.3, SQLite), with five products, two coupons, one customer account and one flat shipping rate. Currency is INR and tax is off, so every total can be checked by hand.

## Scope

19 scenarios, 14 of them P1 (money, stock or order-record correctness) and 5 P2 (supporting behaviour). The full table, with steps and expected results, is in [SCOPE.md §7](SCOPE.md).

| Area | IDs |
|---|---|
| Catalogue and pricing | SHP-01, SHP-02, PDP-01, PRC-01 |
| Cart | CRT-01, CRT-02, CRT-03 |
| Stock rules | STK-01, STK-02, STK-03 |
| Coupons | CPN-01, CPN-02, CPN-03 |
| Totals | TOT-01 |
| Checkout | CHK-01, CHK-02, CHK-03 |
| After the order | ACC-01, ADM-01 |

A separate smoke test (open the shop, complete one Cash on Delivery checkout) was written first to check the environment.

**Test-definition count.** Counted as unique test definitions in the test files (not executions or passes), at commit `83db4c1` (the last commit that changed anything under `tests/`; the count is the same at `b1efc92`): **20 with the smoke test, 19 without it.** Method: lines beginning `test(` under `tests/`, which excludes `test.describe` groups; there are no skipped, focused or generated tests.

Out of scope, and stated up front in [SCOPE.md §3](SCOPE.md): real payment gateways, tax, email, scheduled jobs, MySQL-specific behaviour, performance, security testing, other browsers, accessibility audits, variable products, classic (shortcode) checkout.

## Approach

**Store bootstrapping.** The store is rebuilt from scratch on every run with a [WordPress Playground](https://developer.wordpress.org/playground/) Blueprint ([blueprint/index.ts](../blueprint/index.ts)): it installs the pinned WooCommerce zip and runs a seed script ([blueprint/seed.php](../blueprint/seed.php)). A test-only plugin ([blueprint/pilot-env.php](../blueprint/pilot-env.php)) turns off WP-Cron and Action Scheduler loopback requests. Locally, `npm run store` keeps one store running and tests attach to it through `BASE_URL`; CI never sets `BASE_URL`, so it always tests a fresh store.

**Test data through one file.** Products, prices, coupons and the customer are defined once in [blueprint/data.ts](../blueprint/data.ts). The seed receives it as JSON and the tests import the same object, so a seeded price and an expected price cannot drift apart. The catalogue tests deliberately write expected prices out by hand instead, so a changed price is noticed.

**REST for setup and read-backs.** Each test resets whatever it depends on (stock, prices, coupons) through the WooCommerce REST API, so tests pass in any order and any subset. After every write the outcome is read back by a different route: the order or stock through the REST API, or a different page. The REST client authenticates with the admin session cookie and a nonce, so no API keys are created or stored ([tests/support/wc-rest.ts](../tests/support/wc-rest.ts)). Orders that a test only needs to look at (ACC-01, ADM-01) are created through the REST API, which keeps them fast; full UI checkouts are limited to the scenarios about checkout itself (CHK-02, CHK-03, TOT-01, STK-03).

**Locators and page objects.** Locators use roles and labels. Page objects exist only where they remove duplication: [CartPage](../tests/pages/cart.page.ts) and [CheckoutPage](../tests/pages/checkout.page.ts). There are no fixed sleeps; waits are on visible results or on a specific server response.

**Timeouts and retries.** In CI: 120 s per test and 30 s per assertion. Locally: 300 s and 120 s, because PHP runs as WebAssembly and the development machine (dual-core i3-6006U, 7.9 GB RAM, Windows 10) is slow. No test overrides these. Retries are 0, so a failure is reported, not retried away. One worker, because all tests share one store.

**Zero-assertion reporter.** [reporters/zero-assertions.ts](../reporters/zero-assertions.ts) counts the `expect` steps of every test and fails the run if a test passes without making any, so an empty "green" test cannot slip through.

## CI evidence

Workflow: [.github/workflows/e2e.yml](../.github/workflows/e2e.yml), `ubuntu-latest`, Node 22, retries 0. HTML report uploaded on every run; traces and screenshots on failure; job summary with wall time and `repeat_each` (the `repeat_each` line was added after run 46607455020).

| Run ID | Date | Commit | Trigger | repeat_each | Passed / total | Suite wall time | Slowest test | Zero-assertion check |
|---|---|---|---|---|---|---|---|---|
| 46607455020 | 1 December 2026 | `c2ec87f` | push | 1 (before the input existed) | 20 / 20 | 6 m 22 s | TOT-01, 39.3 s | 20 checked, clean |
| 46612741146 | 1 December 2026 | `b1efc92` | push | 1 | 20 / 20 | 6 m 08 s | TOT-01, 39.4 s | 20 checked, clean |
| 46622672470 | 1 December 2026 | `2eec6ee` | push | 1 | 20 / 20 | 5 m 38 s | TOT-01, 35.8 s | 20 checked, clean |
| 46624806768 | 1 December 2026 | `2eec6ee` | manual (workflow_dispatch) | 3 | 60 / 60 | 20 m 13 s | TOT-01, 44.5 s | 60 checked, clean |

Suite wall time is the "Run full suite" step, which includes booting the store. Dates are the runs' creation dates (UTC). Retries were 0 in every run, so a flaky test could not have passed on a second attempt.

**Stability.** Across the four runs there were 120 test executions (20 + 20 + 20 + 60); 120 passed and none failed. No flake was seen. That is a small sample: it shows no flake in these runs, not that none exists.

**What was tested.** The test files did not change between the four tested commits; the last commit that changed a test file is `83db4c1`. Run 46607455020 tested `c2ec87f`; it predates the `repeat_each` input, so it ran with Playwright's default of 1.

**Timing.** TOT-01 was the slowest test in all four runs. The slowest test in any run took 44.5 s (in the `repeat_each=3` run), about 37% of the 120 s limit; in the three normal runs it was 39.4 s or less, about 33%. In run 46607455020 the five slowest were TOT-01 39.3 s, ADM-01 28.3 s, CHK-03 24.7 s, STK-03 23.5 s and CRT-03 23.1 s; the whole job took 6 m 53 s.

**CI versus the development machine.** CI was about 5x faster, measured on run 46607455020 (for TOT-01, 3.2 min locally against 39.3 s on CI is 4.9x). An earlier estimate of "about 10x" was made before any CI run and was wrong.

Local figures for comparison (single runs on the development machine, store already running): TOT-01 3.2 min; CHK-02 1.8 to 2.7 min; CHK-03 2.2 to 2.5 min (after the fix below); STK-03 2.5 min; ADM-01 2.1 to 2.5 min. A store boot took 144 to 185 s. There was no full-suite local run, by decision: the full suite was run in CI.

## Proof of failure

In three experiments the store was deliberately broken and the unchanged tests were run. Each fault was caught by the scenarios it was expected to break, none slipped through, and the same tests passed again on a store with no fault:

| Fault | Caught by | Failure |
|---|---|---|
| Product page shows the sale price ₹100 too high | PRC-01 | expected ₹499.00, received ₹599.00 |
| Percentage coupons give half the discount | CPN-01, TOT-01 | expected -₹159.80, received -₹79.90; expected -₹89.70, received -₹44.85 |
| Orders no longer reduce stock | STK-03 | expected stock 3, received 5 |

Only these four tests were checked this way; the other 15 scenarios have no fault run. The faults are test-only (`PILOT_FAULT`, off by default, refused in CI). Details, error excerpts and limits: [PROOF-OF-FAILURE.md](docs/PROOF-OF-FAILURE.md).

## Findings and investigations

**No WooCommerce product defects were found.** Every scenario passed on the pinned version and configuration, and the failures and oddities below were a test fault (CHK-03), a login failure caused by my own first version of the debug switch, an environment limitation and one unexplained event, not product defects. Under the failure classification in [SCOPE.md §10](SCOPE.md) only a product defect is called a defect.

### CHK-02: a WordPress "critical error", not reproduced since

*What was seen.* CHK-02 (guest checkout) ended on a WordPress "critical error" page. It was observed during Stage 2 development and has not been reproduced since.

*Investigation.* There was no PHP error logging, so the cause was unknown. I added a diagnostics switch, `PILOT_DEBUG=1`, to the test-only plugin: it redirects PHP's error log to `/wp-content/uploads/pilot-debug.log` (served over HTTP, because the Playground filesystem is not otherwise reachable) and adds a shutdown handler that records fatals. It is off by default and is never set in CI. My first version redefined `WP_DEBUG` constants that Playground already defines, which printed warnings into responses and broke the REST helper's admin login; I replaced it with `ini_set` plus the shutdown handler.

*Result.* After that, CHK-02 passed in all 6 local runs I recorded (5 with the log switched on, 1 without) and in CI run 46607455020. No PHP fatal was logged in the 5 runs with logging on. I checked the handler itself by raising a deliberate fatal (an undefined function in a throwaway plugin, since deleted and never committed): the log received both PHP's own `Fatal error` entry and the handler's `[FATAL …]` line.

*Status.* **Cause unknown; not reproduced.** I have not classified it as a product defect, an environment limitation or a test fault, because there is no evidence for any of them. I did not mark the test `test.fail()` or add retries, since there is nothing reproducible to mark. If it happens again, start the store with `PILOT_DEBUG=1` and read the log.

### SQLite cannot run one wp-admin Orders query

With the debug log on, the only error recorded across the logged runs was a non-fatal database error each time the WooCommerce Orders list in wp-admin opens: SQLite cannot parse a parenthesised `UNION ALL` in the month-filter dropdown query (`SQLSTATE[HY000]: General error: 1 near "UNION": syntax error`). The page still renders and the order list is correct, and ADM-01 passes. Classified as an **environment limitation** (SQLite instead of MySQL), not a product defect, and recorded in [SCOPE.md §4](SCOPE.md).

### CHK-03: a locator failure, fixed

*Failure.* The first local run of CHK-03 failed after the 120 s assertion timeout: `getByText('Casey Customer 12 Marine Drive, Mumbai 400001, Maharashtra, India')` found no element, although the page snapshot showed that text in the shipping address block.

*Cause.* The checkout's address card renders the name and the street and city in separate elements (separate "address section" containers in the page's DOM), so no single element's text equals the joined string; the snapshot joins them with spaces, the DOM does not.

*Fix.* The test now checks each part (name, street, city, PIN code, state) inside the "Shipping address" group. Classified as a **test fault**. After the fix CHK-03 passed in all 5 local runs recorded and in CI run 46607455020. The failing run cost 3.7 minutes, mostly the assertion timeout.

### Other problems found while building, with fixes in the repo

- **Background requests starved checkout.** With WP-Cron and Action Scheduler loopbacks on, each page view spawned extra requests that competed with the browser for Playground's PHP workers, and a checkout took over two minutes. Switched off by the test-only plugin; order creation and stock changes happen inside the checkout request and are unaffected.
- **"Your cart changed during checkout" (HTTP 409).** Clicking Place Order while the checkout block was still sending the address for a shipping update made WooCommerce refuse the order. The shared helper now fills the PIN code last and waits for the server response that carried it ([tests/support/checkout.ts](../tests/support/checkout.ts)).
- **Duplicate "Total:" text** on the confirmation page broke a text locator; tests target the totals table row by role instead.

## Limitations

- A disposable Playground store on SQLite: not production, not MySQL. Timings say nothing about a real host.
- No email, no scheduled jobs, tax off, Cash on Delivery only, Chromium only, block checkout only.
- Stability evidence is four CI runs and 120 test executions, all in one day on the same runner type. It does not cover other days, other runners or long-term drift.
- The proof of failure covers 4 of the 19 scenarios (PRC-01, CPN-01, TOT-01, STK-03). For the other 15 there is no recorded deliberate break; their ability to fail rests on the zero-assertion guard and the read-backs.
- Under the coupon fault TOT-01 stopped at its first wrong value, so its later checks (checkout, confirmation, stored order) were not exercised by that fault.

## What I'd do next

1. Keep recording CI runs over more days to see whether any flake appears; triage any failure from its trace before anything else.
2. Extend the fault injection to the other P1 scenarios, and to faults that corrupt only the stored order, so each read-back check is shown to fail on its own.
3. Run the same scenarios against a MySQL-backed store to see what the SQLite environment hides.
4. Add Firefox and a mobile viewport, then the classic (shortcode) checkout.
5. If the CHK-02 critical error returns, capture it with `PILOT_DEBUG=1` and classify it.
