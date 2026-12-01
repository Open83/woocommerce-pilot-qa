import { test, expect } from '../fixtures';
import { PRODUCTS } from '../../blueprint';
import { CartPage } from '../pages/cart.page';
import {
	addToCartFromProductPage,
	cartContents,
	productUrl,
	storeApiAddItem,
} from '../support/storefront';

test.describe('Cart', () => {
	test('CRT-01 adding 2 notebooks from the product page puts one line of 2 in the cart', async ({ page, wc }) => {
		await wc.resetProducts(['notebook']);

		await addToCartFromProductPage(page, 'notebook', 2);
		const cart = new CartPage(page);
		await cart.goto();

		await expect(cart.quantity('Spiral Notebook')).toHaveValue('2');
		await expect(cart.line('Spiral Notebook')).toContainText('₹398.00');
		await expect(cart.totalsLine('Subtotal')).toContainText('₹398.00');
		// Read back through the Store API, not the page.
		expect(await cartContents(page)).toEqual([['Spiral Notebook', 2]]);
	});

	test('CRT-02 changing the quantity recalculates the line total and the subtotal', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await addToCartFromProductPage(page, 'tshirt', 1);
		const cart = new CartPage(page);
		await cart.goto();
		await expect(cart.line('Classic Cotton T-Shirt')).toContainText('₹799.00');

		await cart.quantity('Classic Cotton T-Shirt').fill('3');
		await cart.quantity('Classic Cotton T-Shirt').press('Tab'); // leaving the field commits the change

		await expect(cart.line('Classic Cotton T-Shirt')).toContainText('₹2,397.00'); // 3 x 799
		await expect(cart.totalsLine('Subtotal')).toContainText('₹2,397.00');
		expect(await cartContents(page)).toEqual([['Classic Cotton T-Shirt', 3]]);
	});

	test('CRT-03 removing items updates the cart, and removing the last one empties it', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt', 'notebook']);
		await addToCartFromProductPage(page, 'tshirt');
		await addToCartFromProductPage(page, 'notebook');
		const cart = new CartPage(page);
		await cart.goto();
		await expect(cart.totalsLine('Subtotal')).toContainText('₹998.00'); // 799 + 199

		await cart.remove('Classic Cotton T-Shirt');

		await expect(cart.line('Classic Cotton T-Shirt')).toHaveCount(0);
		await expect(cart.line('Spiral Notebook')).toContainText('₹199.00');
		await expect(cart.totalsLine('Subtotal')).toContainText('₹199.00');
		expect(await cartContents(page)).toEqual([['Spiral Notebook', 1]]);

		await cart.remove('Spiral Notebook');

		await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
		expect(await cartContents(page)).toEqual([]);
	});
});

test.describe('Stock rules', () => {
	test('STK-01 an out-of-stock product cannot be bought, in the page or by asking the server directly', async ({ page, wc }) => {
		await wc.resetProducts(['tote']); // seeded stock is 0

		// Shop page: no add-to-cart button, only "Read more".
		await page.goto('/shop/');
		const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: PRODUCTS.tote.name }) });
		await expect(card.getByRole('button', { name: /Add to cart/ })).toHaveCount(0);
		await expect(card.getByRole('link', { name: /Read more about/ })).toBeVisible();

		// Product page: says so, and offers no way to add it.
		await page.goto(productUrl('tote'));
		await expect(page.getByText('Out of stock')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Add to cart', exact: true })).toHaveCount(0);

		// The server refuses even when the page's controls are bypassed.
		const refused = await storeApiAddItem(page, await wc.productId('tote'), 1);
		expect(refused).toEqual({ status: 400, code: 'woocommerce_rest_product_out_of_stock' });
		expect(await cartContents(page)).toEqual([]);

		// And the product's stock record still says so.
		expect((await wc.getProduct('tote')).stock_status).toBe('outofstock');
	});

	test('STK-02 asking for more than the stock is refused and the cart never holds more than the stock', async ({ page, wc }) => {
		await wc.resetProducts(['bottle'], { bottle: 5 });
		const bottleId = await wc.productId('bottle');

		// The page itself caps the quantity field at the stock level.
		await page.goto(productUrl('bottle'));
		const quantity = page.getByRole('spinbutton', { name: 'Product quantity' });
		await expect(quantity).toHaveAttribute('max', '5');
		await quantity.fill('6');
		await page.getByRole('button', { name: 'Add to cart', exact: true }).click(); // blocked by the browser's own validation
		expect(await cartContents(page)).toEqual([]);

		// The server enforces the same limit when the page is bypassed.
		const tooMany = await storeApiAddItem(page, bottleId, 6);
		expect(tooMany).toEqual({ status: 400, code: 'woocommerce_rest_product_partially_out_of_stock' });
		expect(await cartContents(page)).toEqual([]);

		// Exactly the stock level is fine, one more is not.
		expect((await storeApiAddItem(page, bottleId, 5)).status).toBe(201);
		const oneMore = await storeApiAddItem(page, bottleId, 1);
		expect(oneMore).toEqual({ status: 400, code: 'woocommerce_rest_product_partially_out_of_stock' });
		expect(await cartContents(page)).toEqual([['Steel Water Bottle', 5]]);
	});
});
