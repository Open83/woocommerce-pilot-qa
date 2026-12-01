import { type Page, expect } from '@playwright/test';
import { PRODUCTS, type ProductKey } from '../../blueprint';

/** WordPress turns a product title into its URL slug like this. */
function slugify(title: string): string {
	return title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function productUrl(key: ProductKey): string {
	return `/product/${slugify(PRODUCTS[key].name)}/`;
}

/** Adds `quantity` of a product from its own page and waits for WooCommerce's confirmation notice. */
export async function addToCartFromProductPage(page: Page, key: ProductKey, quantity = 1): Promise<void> {
	await page.goto(productUrl(key));
	await page.getByRole('spinbutton', { name: 'Product quantity' }).fill(String(quantity));
	await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
	await expect(page.getByRole('alert')).toContainText('added to your cart');
}

/**
 * Adds one product from the shop grid. The button works through a background request, so
 * we wait for the "View cart" link that appears under that product before moving on;
 * navigating earlier would cancel the request and leave the cart empty.
 */
export async function addToCartFromShop(page: Page, key: ProductKey): Promise<void> {
	const { name } = PRODUCTS[key];
	await page.goto('/shop/');
	await page.getByRole('button', { name: `Add to cart: “${name}”` }).click();
	const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
	await expect(card.getByRole('link', { name: 'View cart' })).toBeVisible();
}

/**
 * Empties the current visitor's cart through the Store API. Needed for logged-in
 * customers, whose cart is saved on their account and survives between tests.
 * Failures throw: this is setup, not an assertion.
 */
export async function emptyCart(page: Page): Promise<void> {
	const cart = await page.request.get('/wp-json/wc/store/v1/cart');
	const nonce = cart.headers()['nonce'];
	if (!nonce) throw new Error('Store API did not return a nonce');
	const res = await page.request.delete('/wp-json/wc/store/v1/cart/items', { headers: { Nonce: nonce } });
	if (!res.ok()) throw new Error(`Emptying the cart failed: HTTP ${res.status()}`);
}

/** Reads the cart back from the Store API as [name, quantity] pairs. */
export async function cartContents(page: Page): Promise<[string, number][]> {
	const res = await page.request.get('/wp-json/wc/store/v1/cart');
	if (!res.ok()) throw new Error(`Reading the cart failed: HTTP ${res.status()}`);
	const cart = await res.json();
	return cart.items.map((i: { name: string; quantity: number }) => [i.name, i.quantity]);
}

/** Order id from the confirmation page URL, e.g. /checkout/order-received/42/?key=... */
export function orderIdFromUrl(page: Page): number {
	const match = /\/order-received\/(\d+)\//.exec(page.url());
	if (!match) throw new Error(`Not on an order confirmation page: ${page.url()}`);
	return Number(match[1]);
}

/** Cart totals as the Store API reports them, converted from minor units (paise) to rupees. */
export async function cartTotals(page: Page): Promise<{ subtotal: number; discount: number; shipping: number; total: number }> {
	const res = await page.request.get('/wp-json/wc/store/v1/cart');
	if (!res.ok()) throw new Error(`Reading the cart failed: HTTP ${res.status()}`);
	const { totals } = await res.json();
	const rupees = (minor: string) => Number(minor) / 10 ** totals.currency_minor_unit;
	return {
		subtotal: rupees(totals.total_items),
		discount: rupees(totals.total_discount),
		shipping: rupees(totals.total_shipping),
		total: rupees(totals.total_price),
	};
}

/**
 * Asks the server directly to add a product, the way a script or a modified page could,
 * bypassing the buttons and quantity limits the page puts in front of the visitor.
 * Returns the HTTP status and the error code (if any) instead of throwing, because the
 * tests assert on refusals.
 */
export async function storeApiAddItem(
	page: Page,
	productId: number,
	quantity: number,
): Promise<{ status: number; code: string | undefined }> {
	const cart = await page.request.get('/wp-json/wc/store/v1/cart');
	const nonce = cart.headers()['nonce'];
	if (!nonce) throw new Error('Store API did not return a nonce');
	const res = await page.request.post('/wp-json/wc/store/v1/cart/add-item', {
		data: { id: productId, quantity },
		headers: { Nonce: nonce },
	});
	const body = await res.json();
	return { status: res.status(), code: body.code };
}
