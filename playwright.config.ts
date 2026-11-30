import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: './tests',
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	retries: 0,
	workers: 1,
	reporter: [['list'], ['html', { open: 'never' }]],
	timeout: 300_000,
	expect: { timeout: Number(process.env.PW_EXPECT_TIMEOUT ?? 120_000) },
	use: {
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
	},
});
