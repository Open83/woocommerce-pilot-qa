import { test as base, expect } from '@playwright/test';

/** Same as Playwright's `test`, but baseURL comes from the store started in global setup. */
export const test = base.extend({
	baseURL: async ({}, use) => {
		const url = process.env.BASE_URL;
		if (!url) throw new Error('BASE_URL is not set: global setup did not start a store');
		await use(url);
	},
});
export { expect };
