import { test as base, expect } from '@playwright/test';
import { WooRest } from './support/wc-rest';

type WorkerFixtures = {
	/** Admin-authenticated WooCommerce REST client, for resetting data and reading results back. */
	wc: WooRest;
};

/**
 * Same as Playwright's `test`, plus:
 *  - baseURL comes from the store started in global setup (or BASE_URL), and
 *  - `wc`: a REST client for setup and read-backs (one login per worker).
 */
export const test = base.extend<object, WorkerFixtures>({
	baseURL: async ({}, use) => {
		const url = process.env.BASE_URL;
		if (!url) throw new Error('BASE_URL is not set: global setup did not start a store');
		await use(url);
	},

	wc: [
		async ({ playwright }, use) => {
			const url = process.env.BASE_URL;
			if (!url) throw new Error('BASE_URL is not set: global setup did not start a store');
			const wc = await WooRest.connect(playwright.request, url);
			await use(wc);
			await wc.dispose();
		},
		{ scope: 'worker' },
	],
});

export { expect };
