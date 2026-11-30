import { defineConfig } from '@playwright/test';

/**
 * Timeouts are generous on purpose: WordPress runs as PHP-in-WebAssembly inside
 * Playground, and single page requests take 5-15 s on a modest machine.
 * (The official guide suggests 120 s / 30 s; these were raised after measuring.)
 */
export default defineConfig({
	testDir: './tests',
	globalSetup: './tests/global-setup.ts',
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	retries: 0,
	workers: 1, // one shared store; tests must not run in parallel against it
	reporter: [['list'], ['html', { open: 'never' }]],
	timeout: 300_000,
	expect: { timeout: Number(process.env.PW_EXPECT_TIMEOUT ?? 120_000) },
	use: {
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
	},
});
