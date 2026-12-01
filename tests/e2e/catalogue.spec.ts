import { test, expect } from '../fixtures';
import { PRODUCTS, type ProductKey } from '../../blueprint';
import { CartPage } from '../pages/cart.page';
import { addToCartFromProductPage, productUrl } from '../support/storefront';

const ALL_PRODUCTS = Object.keys(PRODUCTS) as ProductKey[];

// Expected prices are written out here on purpose, not read from the seed data:
// if the seed or the store changes a price, these tests should notice.
const SHOP_PRICES: Record<ProductKey, string> = {
	tshirt: '₹799.00',
	mug: '₹499.00',
	tote: '₹399.00',
	bottle: '₹899.00',
	notebook: '₹199.00',
};

function shopCard(page: import('@playwright/test').Page, key: ProductKey) {
	return page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: PRODUCTS[key].name }) });
}

test.describe('Catalogue', () => {
	test('SHP-01 shop page lists the catalogue with the right prices', async ({ page, wc }) => {
		await wc.resetProducts(ALL_PRODUCTS);

		await page.goto('/shop/');

		await expect(page.getByRole('heading', { name: 'Shop', level: 1 })).toBeVisible();
		await expect(page.getByText('Showing all 5 results')).toBeVisible();
		for (const key of ALL_PRODUCTS) {
			await expect(shopCard(page, key), PRODUCTS[key].name).toContainText(SHOP_PRICES[key]);
		}
	});

	test('SHP-02 search finds a product and says so when nothing matches', async ({ page }) => {
		// The shop page has no search box; the search results page does. So start from an
		// empty results page, as a visitor who mistyped would.
		await page.goto('/?s=zzzzqq&post_type=product');
		await expect(page.getByText('No products were found matching your selection.')).toBeVisible();

		// "mug" matches exactly one product, and WooCommerce sends the visitor straight to it.
		await page.getByRole('searchbox', { name: 'Search' }).fill('mug');
		await page.getByRole('button', { name: 'Search' }).click();
		await expect(page).toHaveURL(new RegExp(`${productUrl('mug')}$`));
		await expect(page.getByRole('heading', { name: 'Ceramic Coffee Mug', level: 1 })).toBeVisible();

		// A term that appears in every product description lists all of them.
		await page.goto('/?s=test+product&post_type=product');
		await expect(page.getByRole('heading', { name: /Search results for/ })).toBeVisible();
		for (const key of ALL_PRODUCTS) {
			await expect(shopCard(page, key), PRODUCTS[key].name).toBeVisible();
		}
	});

	test('PDP-01 product page shows name, price, SKU, stock and an add-to-cart control', async ({ page, wc }) => {
		await wc.resetProducts(['bottle']);

		await page.goto(productUrl('bottle'));

		await expect(page.getByRole('heading', { name: 'Steel Water Bottle', level: 1 })).toBeVisible();
		await expect(page.getByRole('main')).toContainText('₹899.00');
		await expect(page.getByRole('main')).toContainText('SKU: BOTTLE-001');
		await expect(page.getByText('5 in stock')).toBeVisible();
		await expect(page.getByRole('spinbutton', { name: 'Product quantity' })).toHaveValue('1');
		await expect(page.getByRole('button', { name: 'Add to cart', exact: true })).toBeEnabled();
	});

	test('PRC-01 sale price is shown as the current price everywhere, regular price is struck through', async ({ page, wc }) => {
		await wc.resetProducts(['mug', 'tshirt']);

		// Shop page: the mug is marked as on sale, the T-shirt is not.
		await page.goto('/shop/');
		// WooCommerce prints the old price in <del> (struck through) and the current one in <ins>, both aria-hidden
		// because a separate screen-reader sentence carries the same information, hence includeHidden.
		await expect(shopCard(page, 'mug').getByRole('deletion', { includeHidden: true })).toContainText('₹650.00');
		await expect(shopCard(page, 'mug').getByRole('insertion', { includeHidden: true })).toContainText('₹499.00');
		await expect(shopCard(page, 'mug').getByRole('link', { name: /Product on sale/ })).toBeVisible();
		await expect(shopCard(page, 'tshirt').getByRole('deletion', { includeHidden: true })).toHaveCount(0);
		await expect(shopCard(page, 'tshirt').getByRole('link', { name: /Product on sale/ })).toHaveCount(0);

		// Product page.
		await page.goto(productUrl('mug'));
		await expect(page.getByRole('main').getByRole('deletion', { includeHidden: true })).toContainText('₹650.00');
		await expect(page.getByRole('main').getByRole('insertion', { includeHidden: true })).toContainText('₹499.00');
		await expect(page.getByText('Sale!')).toBeVisible();

		// Cart: the customer is charged the sale price.
		await addToCartFromProductPage(page, 'mug');
		const cart = new CartPage(page);
		await cart.goto();
		await expect(cart.line('Ceramic Coffee Mug')).toContainText('₹499.00');
		await expect(cart.totalsLine('Subtotal')).toContainText('₹499.00');
		// The cart also shows the previous price and the saving (650 - 499 = 151).
		await expect(cart.line('Ceramic Coffee Mug')).toContainText('Save ₹151.00');
	});
});
