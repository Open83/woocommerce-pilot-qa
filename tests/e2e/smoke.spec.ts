import { test, expect } from '@playwright/test';
import { runCLI, type RunCLIServer } from '@wp-playground/cli';
import { buildBlueprint } from '../../blueprint';

let cli: RunCLIServer;

test.beforeAll(async () => {
	test.setTimeout(300_000); // first boot downloads WordPress + WooCommerce
	cli = await runCLI({ command: 'server', blueprint: buildBlueprint() as never });
});

test.afterAll(async () => {
	await cli?.[Symbol.asyncDispose]();
});

test('guest can open the shop and complete a Cash on Delivery checkout', async ({ page }) => {
	await page.goto(`${cli.serverUrl}/shop/`);
	await expect(page.getByRole('heading', { name: 'Shop' })).toBeVisible();

	await page.getByRole('button', { name: 'Add to cart: “Classic Cotton T-Shirt”' }).click();
	await expect(page.getByRole('link', { name: 'View cart' })).toBeVisible(); // add-to-cart request finished
	await page.goto(`${cli.serverUrl}/checkout/`);

	await page.getByLabel('Email address').fill('guest@example.test');
	await page.getByLabel('First name').fill('Gina');
	await page.getByLabel('Last name').fill('Guest');
	await page.getByLabel('Address', { exact: true }).fill('1 Test Street');
	await page.getByLabel('City').fill('Testville');
	await page.getByLabel('ZIP Code').fill('90001');
	await page.getByLabel('Phone (optional)').fill('5555550100');

	await page.getByRole('radio', { name: /Cash on delivery/ }).check();
	await page.getByRole('button', { name: 'Place Order' }).click();

	await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
	await expect(page.getByRole('row', { name: /^Total:/ })).toContainText('$25.00'); // 20.00 + 5.00 flat rate
});
