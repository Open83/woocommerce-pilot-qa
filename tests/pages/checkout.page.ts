import { type Locator, type Page, expect } from '@playwright/test';
import { fillCheckoutAddress, type CheckoutAddress } from '../support/checkout';

/** The block checkout page (Cash on Delivery is the only payment method). */
export class CheckoutPage {
	constructor(readonly page: Page) {}

	async goto(): Promise<void> {
		await this.page.goto('/checkout/');
		await expect(this.page.getByRole('button', { name: 'Place Order' })).toBeVisible();
	}

	fillGuestDetails(address: CheckoutAddress): Promise<void> {
		return fillCheckoutAddress(this.page, address);
	}

	/** A line of the order summary ("Subtotal", "Discount", "Flat rate", "Total"). Same markup as the cart totals. */
	totalsLine(label: string): Locator {
		return this.page
			.locator('.wc-block-components-totals-item')
			.filter({ hasText: new RegExp(`^${label}`) });
	}

	async placeOrder(): Promise<void> {
		await this.page.getByRole('button', { name: 'Place Order' }).click();
	}
}
