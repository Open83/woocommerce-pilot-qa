import { defineConfig } from '@playwright/test';

/**
 * Timeouts: CI uses the values from WordPress's Playground guide (120 s test, 30 s assertion).
 * Local runs use higher limits because WordPress runs as PHP-in-WebAssembly and a page
 * request takes 5-15 s on the modest development machine (CI is about 5x faster, measured on GitHub Actions run 46607455020).
 * If a CI test needs more than the CI limit, fix that test or raise it per test with an
 * explanation; do not raise it globally.
 */
const isCI = !!process.env.CI;

export default defineConfig({
	testDir: './tests',
	globalSetup: './tests/global-setup.ts',
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	retries: 0,
	workers: 1, // one shared store; tests must not run in parallel against it
	reporter: [['list'], ['html', { open: 'never' }], ['./reporters/zero-assertions.ts']],
	timeout: isCI ? 120_000 : 300_000,
	expect: { timeout: isCI ? 30_000 : 120_000 },
	use: {
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
	},
});
