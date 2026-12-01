import { test, expect } from '../fixtures';
import { GUEST } from '../../blueprint';
import { CartPage } from '../pages/cart.page';
import { CheckoutPage } from '../pages/checkout.page';
import { addToCartFromProductPage, cartTotals, orderIdFromUrl } from '../support/storefront';

test.describe('Coupons', () => {
	test('CPN-01 a valid coupon takes 10% off the cart and the total adds up', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await wc.resetCoupons();
		await addToCartFromProductPage(page, 'tshirt', 2);
		const cart = new CartPage(page);
		await cart.goto();

		await cart.applyCoupon('SAVE10');

		// 2 x 799 = 1598.00; 10% = 159.80; + 99.00 shipping = 1537.20
		await expect(cart.totalsLine('Subtotal')).toContainText('₹1,598.00');
		await expect(cart.totalsLine('Discount')).toContainText('-₹159.80');
		await expect(cart.totalsLine('Discount')).toContainText('Coupon: save10'); // WooCommerce lower-cases codes
		await expect(cart.totalsLine('Flat rate')).toContainText('₹99.00');
		await expect(cart.totalsLine('Estimated total')).toContainText('₹1,537.20');
		// Read back through the Store API.
		expect(await cartTotals(page)).toEqual({ subtotal: 1598, discount: 159.8, shipping: 99, total: 1537.2 });
	});

	test('CPN-02 an unknown coupon code is rejected and nothing changes', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await wc.resetCoupons();
		await addToCartFromProductPage(page, 'tshirt');
		const cart = new CartPage(page);
		await cart.goto();

		await cart.applyCoupon('NOTACODE');

		await expect(page.getByRole('alert')).toContainText('Coupon "notacode" cannot be applied because it does not exist.');
		await expect(cart.totalsLine('Discount')).toHaveCount(0);
		await expect(cart.totalsLine('Estimated total')).toContainText('₹898.00'); // 799 + 99
		expect(await cartTotals(page)).toEqual({ subtotal: 799, discount: 0, shipping: 99, total: 898 });
	});

	test('CPN-03 an expired coupon is rejected and nothing changes', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await wc.resetCoupons();
		await addToCartFromProductPage(page, 'tshirt');
		const cart = new CartPage(page);
		await cart.goto();

		await cart.applyCoupon('EXPIRED10');

		await expect(page.getByRole('alert')).toContainText('Coupon "expired10" has expired.');
		await expect(cart.totalsLine('Discount')).toHaveCount(0);
		await expect(cart.totalsLine('Estimated total')).toContainText('₹898.00');
		expect(await cartTotals(page)).toEqual({ subtotal: 799, discount: 0, shipping: 99, total: 898 });
	});
});

test.describe('Totals', () => {
	test('TOT-01 subtotal, discount, shipping and total agree in the cart, at checkout, on the confirmation and in the stored order', async ({ page, wc }) => {
		await wc.resetProducts(['mug', 'notebook']);
		await wc.resetCoupons();
		await addToCartFromProductPage(page, 'mug', 1); // on sale: 499
		await addToCartFromProductPage(page, 'notebook', 2); // 2 x 199 = 398

		// Cart. 499 + 398 = 897.00; 10% = 89.70; + 99.00 shipping = 906.30
		const cart = new CartPage(page);
		await cart.goto();
		await cart.applyCoupon('SAVE10');
		await expect(cart.totalsLine('Subtotal')).toContainText('₹897.00');
		await expect(cart.totalsLine('Discount')).toContainText('-₹89.70');
		await expect(cart.totalsLine('Flat rate')).toContainText('₹99.00');
		await expect(cart.totalsLine('Estimated total')).toContainText('₹906.30');

		// Checkout shows the same figures.
		const checkout = new CheckoutPage(page);
		await checkout.goto();
		await expect(checkout.totalsLine('Subtotal')).toContainText('₹897.00');
		await expect(checkout.totalsLine('Discount')).toContainText('-₹89.70');
		await expect(checkout.totalsLine('Flat rate')).toContainText('₹99.00');
		await expect(checkout.totalsLine('Total')).toContainText('₹906.30');

		// Place the order; the confirmation page shows the same total.
		await checkout.fillGuestDetails(GUEST);
		await checkout.placeOrder();
		await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
		await expect(page.getByRole('row', { name: /^Total:/ })).toContainText('₹906.30');

		// The order as stored, read through the REST API.
		const order = await wc.getOrder(orderIdFromUrl(page));
		expect(order.total).toBe('906.30');
		expect(order.discount_total).toBe('89.70');
		expect(order.shipping_total).toBe('99.00');
		expect(order.coupon_lines.map((c) => c.code)).toEqual(['save10']);
	});
});
