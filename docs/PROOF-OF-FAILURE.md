# Proof of failure

A green suite means little unless it can go red. This page shows that three of the P1 scenarios do fail when the store is deliberately broken, and pass again when it is not.

## Method

- A test-only plugin, [blueprint/pilot-faults.php](../blueprint/pilot-faults.php), changes the store's behaviour. **The tests are not touched.** They only see a store that behaves wrongly.
- The plugin is off by default: it is written into the store only when `PILOT_FAULT=<name>` is set while the store boots, so with the variable unset it does not exist in the store. CI never sets it, and the blueprint refuses to build if both `CI` and `PILOT_FAULT` are set.
- Each fault was mapped to the scenario IDs it should break **before** it was run (the mapping is in comments in `pilot-faults.php`).
- For each fault: boot a store with the fault, run **only** the tests it should break with `--trace on`, record the result, then boot a store with no fault and run the same tests again.
- All runs were on the development machine on 1 December 2026, against the pinned versions (WordPress 7.1.5, WooCommerce 11.3.1, PHP 8.3, SQLite), with the test code at commit `bc377e0` (the tests are unchanged since `83db4c1`). Local timeouts apply (300 s per test, 120 s per assertion), which is why a failing assertion takes about two minutes to give up.

To reproduce one:

```bash
PILOT_FAULT=stock-not-reduced npm run store                          # terminal 1
BASE_URL=http://127.0.0.1:9400 npx playwright test -g "STK-03" --trace on   # terminal 2
```

## Summary

| Fault | Should break | Actually failed | Slipped through | Clean re-run |
|---|---|---|---|---|
| `sale-price-wrong` | PRC-01 | PRC-01 | none | PRC-01 passed |
| `coupon-half-discount` | CPN-01, TOT-01 | CPN-01, TOT-01 | none | CPN-01, TOT-01 passed |
| `stock-not-reduced` | STK-03 | STK-03 | none | STK-03 passed |

The clean re-run was one run of all four distinct tests on a store with no fault: **4 passed, 0 failed**, and the store log contained no fault-injection notice.

**No test that should have failed passed.** That is a result about these three faults only; see [What this does not show](#what-this-does-not-show).

## Fault 1: `sale-price-wrong`

**Fault.** On a product's own page, the sale price is shown ₹100 higher than it really is (the mug's ₹499.00 is shown as ₹599.00). The shop grid and the cart still use the real price.

**Expected to fail:** PRC-01 (sale price shown correctly), at the product-page step.

**Actual:** PRC-01 failed (3.0 min, mostly the 120 s assertion timeout).

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('main').getByRole('insertion', { includeHidden: true })
Expected substring: "₹499.00"
Received string:    "₹599.00"
Timeout: 120000ms

> 84 | await expect(page.getByRole('main').getByRole('insertion', { includeHidden: true })).toContainText('₹499.00');
```

The earlier shop-page assertion (line 76) passed, which matches a fault that affects only the product page. The test stopped at the first wrong value, so its cart assertions were not reached.

**Clean re-run:** PRC-01 passed (1.5 min).

## Fault 2: `coupon-half-discount`

**Fault.** Percentage coupons take half of what they should: `SAVE10` gives 5% instead of 10%.

**Expected to fail:** CPN-01 (valid coupon) and TOT-01 (totals agree end to end). Not expected to affect CPN-02 or CPN-03, which are about coupons being refused; those were not run.

**Actual:** CPN-01 and TOT-01 both failed.

CPN-01 (4.0 min):

```
Locator: locator('.wc-block-components-totals-item').filter({ hasText: /^Discount/ })
Expected substring: "-₹159.80"
Received string:    "Discount-₹79.90save10Coupon: save10"

> 19 | await expect(cart.totalsLine('Discount')).toContainText('-₹159.80');
```

TOT-01 (4.4 min):

```
Locator: locator('.wc-block-components-totals-item').filter({ hasText: /^Discount/ })
Expected substring: "-₹89.70"
Received string:    "Discount-₹44.85save10Coupon: save10"

> 70 | await expect(cart.totalsLine('Discount')).toContainText('-₹89.70');
```

Both received exactly half of the expected discount.

**Clean re-run:** CPN-01 passed (2.0 min) and TOT-01 passed (4.0 min).

## Fault 3: `stock-not-reduced`

**Fault.** Placing an order no longer takes the items out of stock.

**Expected to fail:** STK-03 (stock goes down by the quantity bought).

**Actual:** STK-03 failed (2.6 min). The checkout itself succeeded and the order total was right; the failure is in the read-back of the stock level through the REST API:

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 3
Received: 5

> 89 | expect(bottle.stock_quantity).toBe(3);
```

**Clean re-run:** STK-03 passed (2.5 min).

## Trace

One trace is kept for inspection: the PRC-01 failure under `sale-price-wrong`. It is a local file, not in the repository (`traces/` is gitignored):

```bash
npx playwright show-trace traces/PRC-01-sale-price-wrong-fault.zip
```

## What this does not show

- **Three faults, not the whole suite.** Only PRC-01, CPN-01, TOT-01 and STK-03 were shown to fail under a fault. The other 15 scenarios have no recorded fault run.
- **A test stops at its first wrong value.** Under the coupon fault, TOT-01 failed at the cart step, so its checkout, confirmation and stored-order (REST) assertions were not exercised by that fault. A fault that corrupted only the stored order would be a separate experiment.
- **The faults are mine.** They were chosen to map cleanly onto scenario IDs, not drawn from real defects. No WooCommerce product defect was found in this project.
- **CPN-02 and CPN-03 were not run under the coupon fault**, so there is no evidence either way on how they behave when a coupon discounts the wrong amount. The expectation that they are unaffected is untested.
- Single runs on a local store; the failures were not repeated.
