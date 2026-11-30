import { type Page } from '@playwright/test';

export interface CheckoutAddress {
	email: string;
	firstName: string;
	lastName: string;
	address1: string;
	city: string;
	stateName: string;
	postcode: string;
	phone: string;
}

/**
 * Fills the block-checkout address form for an Indian address.
 *
 * Why the wait at the end: the checkout block sends the address to the server a moment
 * after it changes (to recalculate shipping). If "Place Order" is clicked while that
 * update is still in flight, WooCommerce rejects the order with "Your cart changed
 * during checkout" (HTTP 409). The PIN code is therefore filled last, and we wait for
 * the server response that carried it. That is a wait on a real event, not a sleep.
 */
export async function fillCheckoutAddress(page: Page, a: CheckoutAddress): Promise<void> {
	await page.getByLabel('Email address').fill(a.email);
	await page.getByLabel('First name').fill(a.firstName);
	await page.getByLabel('Last name').fill(a.lastName);
	await page.getByLabel('Address', { exact: true }).fill(a.address1);
	await page.getByLabel('City').fill(a.city);
	await page.getByLabel('State').selectOption({ label: a.stateName });
	await page.getByLabel('Phone (optional)').fill(a.phone);

	const addressSaved = page.waitForResponse(
		(r) =>
			r.request().method() === 'POST' &&
			r.url().includes('/wc/store/v1/') &&
			(r.request().postData() ?? '').includes(a.postcode),
	);
	await page.getByLabel('PIN Code').fill(a.postcode);
	await addressSaved;
}
