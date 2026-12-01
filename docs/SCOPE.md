# Test Scope: WooCommerce Store Automation Pilot

> **This is a sample pilot, not client work.** The store, data and "client" are fictional. The document is written the way it would be handed to a paying client before any tests are built.

| | |
|---|---|
| Version | 1.0 (draft for approval) |
| Date | 2026-11-30 |
| Target | A WooCommerce store: shop, cart, checkout (Cash on Delivery), customer account, order administration |
| Tooling | Playwright Test (TypeScript), Chromium, GitHub Actions |

## 1. Purpose

Show, on a small and fully controlled store, how a fixed-scope automation pilot works: a short list of the checks that matter most for revenue and stock accuracy, built as readable automated tests, run on every code change, and reported honestly, including what was *not* tested.

The pilot protects one thing above all: **a customer can buy a product, is charged the right amount, and the shop's records (order, status, stock) end up correct.**

## 2. In scope

| Area | What is covered |
|---|---|
| Catalogue | Shop listing, product search, product page, regular and sale price display |
| Cart | Add, change quantity, remove, cart subtotal |
| Stock rules | An out-of-stock product cannot be bought; quantity above stock is refused |
| Coupons | A valid percentage coupon, an invalid code, an expired coupon |
| Totals | Subtotal, discount, shipping and total: in the cart, at checkout, on the order confirmation, and in the stored order |
| Checkout | Required-field validation; guest checkout; logged-in checkout; Cash on Delivery |
| After the order | Order visible in the customer's My Account; order visible in wp-admin with the correct total and status; stock reduced |
| Delivery of the work | Tests, seed data, CI pipeline, HTML report, a written results report |

## 3. Out of scope

| Item | Why |
|---|---|
| Real payment gateways (cards, UPI, wallets, 3-D Secure) | Needs gateway sandboxes and credentials; Cash on Delivery is the offline method used to exercise the order flow |
| **GST / tax** | Tax is switched off in the test store so every total can be checked by hand. Tax rules are a separate, larger test effort |
| **Emails** | The test environment has no mail transport (confirmed: `wp_mail()` returns `false`). No email is sent or checked |
| **Scheduled jobs** | WP-Cron and Action Scheduler background runners are **disabled** in this environment (see §4). Anything that depends on a schedule is untested |
| **MySQL-specific behaviour** | The test store runs on **SQLite**, not MySQL/MariaDB. Query behaviour, collation, locking and migration issues specific to MySQL cannot be detected here |
| **Performance and load** | The environment runs PHP as WebAssembly; its timings say nothing about a real host |
| Security testing | No penetration, injection, or access-control testing. Login is used only as a way to reach pages |
| Other browsers and devices | Chromium (desktop) only. Firefox, Safari and mobile viewports can be added as a follow-up |
| Accessibility audit, visual regression | Not covered. Locators use accessible roles and labels, which gives some incidental coverage but is not an audit |
| Variable products, bundles, subscriptions, refunds, multi-currency, multiple shipping zones | Not present in the test store |
| Admin product management, plugin or theme upgrade testing | Not part of the purchase flow |
| Classic (shortcode) checkout | The store uses WooCommerce's block checkout, the current default. The classic checkout is not tested |

## 4. Environment

The store is created from scratch on every run by a [WordPress Playground](https://developer.wordpress.org/playground/) Blueprint, so results are reproducible and nothing carries over between runs.

| Component | Version / setting |
|---|---|
| PHP | 8.3 (pinned) |
| WordPress | 7.1.5 (pinned) |
| WooCommerce | 11.3.1 (pinned) |
| Playground CLI | 3.1.67 (pinned) |
| Playwright Test | 1.65.1 (pinned) |
| Browser | Chromium, as installed by Playwright |
| Database | SQLite (Playground default) |
| Currency / tax | INR (₹), tax disabled |
| Payment | Cash on Delivery only |
| Shipping | One flat-rate method, ₹99, applied to every destination |
| Theme | The default block theme that ships with the pinned WordPress version |
| CI | GitHub Actions, `ubuntu-latest`, Node.js 22, retries 0 |

**Known differences from a normal hosted store** (all are limits on what the results can tell you):

- SQLite instead of MySQL (see §3).
- No email, no scheduled jobs: WP-Cron and Action Scheduler async runners are turned off by a small test-only plugin (`blueprint/pilot-env.php`). With them on, each page view spawned background requests that starved the browser's requests of PHP workers and a checkout took over two minutes. Order creation and stock changes happen during the checkout request and are unaffected.
- SQLite cannot run one query that WooCommerce's wp-admin Orders list issues (a parenthesised `UNION ALL` in the month-filter dropdown). It logs a non-fatal database error each time that page opens; the page still renders and the order list is correct, so ADM-01 is unaffected. This is an environment limitation, not a product defect.
- A fresh boot takes about three minutes on the development machine used so far; on CI the whole suite (store boot included) ran in 6 m 22 s in run 46607455020.

## 5. Test data

Created by the blueprint (`blueprint/seed.php`), from a single data file (`blueprint/data.ts`) that the tests also import, so expected prices cannot drift from seeded prices.

| Product | SKU | Price (₹) | Stock | Purpose |
|---|---|---|---|---|
| Classic Cotton T-Shirt | TSHIRT-001 | 799 | 50 | Standard item |
| Ceramic Coffee Mug | MUG-001 | 650, **on sale at 499** | 50 | Sale price |
| Canvas Tote Bag | TOTE-001 | 399 | **0 (out of stock)** | Out-of-stock rules |
| Steel Water Bottle | BOTTLE-001 | 899 | **5** | Stock reduction and quantity limit |
| Spiral Notebook | NOTEBOOK-001 | 199 | 50 | Small-value line item |

| Other data | Value |
|---|---|
| Valid coupon | `SAVE10`: 10% off the cart |
| Expired coupon | `EXPIRED10`: 10% off, expired 2020-01-01 |
| Shipping | Flat rate ₹99 |
| Customer account | `testcustomer`, with a saved address in Mumbai, Maharashtra, 400001 |
| Admin account | Playground default administrator |
| Guest | Address in Bengaluru, Karnataka, 560025, created per test |

## 6. Assumptions

1. Amounts are whole rupees and display with two decimals (₹799.00); thousands use a comma (₹1,537.20).
2. The seeded data is the starting point, but **each test creates or resets whatever it changes** (cart, orders, stock) so tests pass in any order and any subset.
3. A Cash on Delivery order is expected to be created as **Processing**. This is WooCommerce's default for physical products; it is confirmed against the live store on the first run, and any difference is reported rather than assumed.
4. Exact wording of validation and coupon messages is recorded from the running store when the tests are written; the scenarios below describe the *meaning* of each message.
5. Whether the default theme offers a search box on the shop page is confirmed when the tests are written. If not, search is exercised through the store's standard search URL and that is noted in the report.
6. The pinned WooCommerce version is the system under test. Defects found are in that version and configuration, not in any customisation.

## 7. Scenarios

Priority: **P1** = money, stock or order-record correctness (must pass for the store to be trusted). **P2** = supporting behaviour.
"Cut" = the order in which I would drop scenarios if CI turns out too slow (1 = drop first). P1 scenarios are not on the cut list.

Every scenario checks the *outcome*, not that a page loaded, and after any write reads the result back through a different route (the order or stock via the WooCommerce REST API, or a different page).

| ID | Pri | Scenario | Expected result | Cut |
|---|---|---|---|---|
| SHP-01 | P1 | Shop page lists the catalogue | All five products appear with the right names and prices: 799.00, 499.00 (mug), 399.00, 899.00, 199.00 | |
| SHP-02 | P2 | Search | Searching "mug" returns only Ceramic Coffee Mug. Searching for a non-existent term shows a "no products found" message | 1 |
| PDP-01 | P2 | Product page | The Steel Water Bottle page shows its name, ₹899.00, SKU BOTTLE-001, an availability indication and an enabled add-to-cart control | 2 |
| PRC-01 | P1 | Sale price is shown correctly | Mug shows ₹650.00 struck through and ₹499.00 as the current price, with a Sale marker, on the shop and product pages. In the cart the line price is ₹499.00. The T-shirt shows no sale marker | |
| CRT-01 | P1 | Add to cart | Adding 2 × Spiral Notebook from its product page gives a cart with one line, quantity 2, line total ₹398.00, subtotal ₹398.00 | |
| CRT-02 | P1 | Update quantity | Changing the T-shirt from 1 to 3 in the cart updates the line total to ₹2,397.00 and the subtotal to ₹2,397.00 | |
| CRT-03 | P2 | Remove items | With T-shirt and notebook in the cart, removing the T-shirt leaves only the notebook (₹199.00). Removing the last item shows the empty-cart message | 4 |
| STK-01 | P1 | Out-of-stock product cannot be bought | The tote bag shows "Out of stock" with no add-to-cart control on the shop and product pages. A direct add request to the server is also refused and the cart stays empty | |
| STK-02 | P2 | Quantity above stock is refused | Asking for 6 Steel Water Bottles (stock 5) is refused with a stock message; the cart never holds more than 5 | 3 |
| CPN-01 | P1 | Valid coupon | `SAVE10` on 2 × T-shirt: subtotal ₹1,598.00, discount −₹159.80, shipping ₹99.00, total ₹1,537.20 | |
| CPN-02 | P2 | Invalid coupon | An unknown code is rejected with a "does not exist" style message; subtotal and total are unchanged and no discount line appears | 5 |
| CPN-03 | P1 | Expired coupon | `EXPIRED10` is rejected with an "expired" message; subtotal and total are unchanged and no discount line appears | |
| TOT-01 | P1 | Totals are consistent end to end | Basket: 1 mug (sale) + 2 notebooks, with `SAVE10`. Subtotal ₹897.00, discount −₹89.70, shipping ₹99.00, total ₹906.30, identical in the cart, at checkout and on the confirmation page. The stored order read back through the REST API has the same total, discount and shipping | |
| CHK-01 | P1 | Required-field validation | Placing an order with the form empty shows an error for each required field (email, first and last name, address, city, state, PIN code), stays on the checkout page and creates no order (order count read back unchanged) | |
| CHK-02 | P1 | Guest checkout | A guest buys 1 × T-shirt with Cash on Delivery. The confirmation shows total ₹898.00. The order read back via REST is Processing, total 898.00, with the guest's email and no customer account | |
| CHK-03 | P1 | Logged-in checkout | `testcustomer` logs in and buys 1 × T-shirt. Saved address and email are pre-filled. The order read back via REST belongs to that customer, total 898.00 | |
| ACC-01 | P1 | Order appears in My Account | For an order placed by `testcustomer`, My Account → Orders lists it with the right order number, status and total (₹898.00), and its detail page shows the product | |
| ADM-01 | P1 | Order appears in wp-admin | In WooCommerce → Orders the new order is listed with total ₹898.00 and status Processing, and its edit page shows the correct line item and total | |
| STK-03 | P1 | Stock reduces after an order | Buying 2 × Steel Water Bottle (₹1,897.00 incl. shipping) takes stock from 5 to 3, read back via the REST API | |

**Counts:** 19 scenarios: 14 × P1, 5 × P2.

**If CI is slow:** drop SHP-02, PDP-01, STK-02, CRT-03 and CPN-02 first (in that order). That leaves the 14 P1 scenarios that protect revenue and stock. If that is still too slow, the next saving is running ACC-01 and ADM-01 against one order created through the REST API instead of through the checkout page.

## 8. Test-design notes

These are decisions taken from what the store actually does, so that tests stay readable and don't flake.

1. **Block checkout.** WooCommerce 11 builds the cart and checkout from blocks. Fields are found by accessible label, and the labels depend on the country: for India the form has a *State* dropdown and a *PIN Code* field. The cart and checkout update through background requests, so tests wait for a visible result (for example the "View cart" link after adding to the cart) and never use fixed sleeps.
2. **Duplicate "Total:" text.** The order confirmation page shows "Total:" twice: once in the summary strip and once in the totals table. A text locator for "Total:" matches both and fails. Tests target the table row by role, `getByRole('row', { name: /^Total:/ })`.
3. **Coupon codes are stored in lower case.** WooCommerce normalises `SAVE10` to `save10`; tests compare codes case-insensitively.
4. **Slow environment.** A single page request takes roughly 5 to 15 seconds on the development machine, and one guest checkout test takes a few minutes there. Timeouts are therefore set high (300 s per test, 120 s per assertion) and the suite uses one worker against one shared store. Slowness is never "fixed" with a sleep.
5. **Read-backs.** After every write the outcome is read back through a different route: the WooCommerce REST API (authenticated with the admin session cookie and a nonce, so no API keys are stored), My Account, or wp-admin.
6. **Cost control.** Placing an order through the UI is the slowest step. Full UI checkouts are limited to the scenarios that are about checkout itself (CHK-02, CHK-03, TOT-01, STK-03). Setup that is not under test, such as creating an order to view in My Account, uses the REST API.
7. **Zero-assertion guard.** A small custom reporter fails the run if any test finishes with no assertions, so an empty "green" test cannot slip through.

## 9. Deliverables

1. Playwright test suite (TypeScript) covering §7, with page objects only where they remove duplication.
2. Blueprint and seed data that rebuild the store from scratch, plus a way to run against an already-running store for fast local work.
3. GitHub Actions workflow running the full suite, with the HTML report uploaded on every run and traces uploaded on failure.
4. `docs/PROOF-OF-FAILURE.md`: for the totals, coupon and stock tests, evidence that each can fail (what was deliberately broken and the failure message).
5. [`docs/CASE_STUDY.md`](CASE_STUDY.md): the written results: context, scope, approach, CI evidence, findings and investigations, limitations (including what was not tested) and next steps. It replaces the separate results report originally planned here.
6. `README.md`: how to run it, how to add a test, pinned versions, run time, limitations.

## 10. How results are reported

- **Per run:** Playwright's HTML report (every test, steps, screenshots and traces for failures) as a CI artefact, plus a pass/fail line in the console.
- **Per engagement:** [`docs/CASE_STUDY.md`](CASE_STUDY.md), giving the CI results (passed and failed counts, timings), each finding or investigation with what was seen and how it was classified, and an explicit list of what was not tested. A defect, if one were found, would be listed there with steps to reproduce and expected versus actual result.
- **Classifying a failure:** a failing test is recorded as one of *product defect*, *environment limitation* (for example SQLite, no email) or *test fault*. Only the first is called a defect.
- **No invented numbers:** counts, timings and defects in the report come from actual runs; anything that could not be verified is labelled as such.

## 11. Approval

Scope approved when the scenario list in §7 is confirmed, with any scenarios added, removed or re-prioritised. Test build starts after approval.
