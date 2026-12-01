import { type Locator, type Page, expect } from '@playwright/test';

/** The block cart page. Used by every cart, coupon and totals scenario. */
export class CartPage {
	constructor(readonly page: Page) {}

	async goto(): Promise<void> {
		await this.page.goto('/cart/');
		// The cart renders placeholder rows first and fills them in once its data has loaded.
		await expect(this.page.getByRole('row', { name: /Loading products in cart/ })).toHaveCount(0);
	}

	/** The table row for one product (matched through its product link). */
	line(productName: string): Locator {
		return this.page
			.getByRole('row')
			.filter({ has: this.page.getByRole('link', { name: productName, exact: true }) });
	}

	quantity(productName: string): Locator {
		return this.page.getByRole('spinbutton', { name: `Quantity of ${productName} in your cart.` });
	}

	async remove(productName: string): Promise<void> {
		await this.page.getByRole('button', { name: `Remove ${productName} from cart` }).click();
	}

	/**
	 * One line of the cart totals ("Subtotal", "Discount", "Flat rate", "Estimated total").
	 * The totals have no table or ARIA roles, so this is the one place a CSS class is used.
	 */
	totalsLine(label: string): Locator {
		return this.page
			.locator('.wc-block-components-totals-item')
			.filter({ hasText: new RegExp(`^${label}`) });
	}

	/** Opens the coupon form (collapsed on every page load) and submits a code. */
	async applyCoupon(code: string): Promise<void> {
		await this.page.getByRole('button', { name: 'Add coupons' }).click();
		await this.page.getByRole('textbox', { name: 'Enter code' }).fill(code);
		await this.page.getByRole('button', { name: 'Apply' }).click();
	}
}
