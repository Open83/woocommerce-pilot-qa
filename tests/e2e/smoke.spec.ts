import { test, expect } from '../fixtures';
import { GUEST, PRODUCTS, SHIPPING } from '../../blueprint';
import { fillCheckoutAddress } from '../support/checkout';
import { inr } from '../support/money';

test('guest can open the shop and complete a Cash on Delivery checkout', async ({ page }) => {
	await page.goto('/shop/');
	await expect(page.getByRole('heading', { name: 'Shop' })).toBeVisible();

	await page.getByRole('button', { name: `Add to cart: “${PRODUCTS.tshirt.name}”` }).click();
	await expect(page.getByRole('link', { name: 'View cart' })).toBeVisible(); // add-to-cart request finished
	await page.goto('/checkout/');

	await fillCheckoutAddress(page, GUEST);

	await page.getByRole('radio', { name: /Cash on delivery/ }).check();
	await page.getByRole('button', { name: 'Place Order' }).click();

	await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
	// Totals table on the confirmation page (the "Total:" text also appears in the summary strip).
	await expect(page.getByRole('row', { name: /^Total:/ })).toContainText(
		inr(PRODUCTS.tshirt.regular + SHIPPING.cost),
	);
});
