import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * Cross-browser and mobile run: the SAME tests as the main suite (tests/e2e), unchanged, on five profiles.
 * It is additive. `playwright.config.ts` (Chromium only) and `.github/workflows/e2e.yml` are untouched, so the
 * stability record in the README (four runs, 120 of 120 executions, retries 0) still describes exactly that workflow.
 *
 *   npm run test:cross-browser            all five profiles
 *   npm run test:cross-browser -- --project=webkit
 *
 * Profiles:
 *   chromium, firefox, webkit   desktop engines (webkit is the engine Safari uses)
 *   pixel-7                     Chromium with Pixel 7 emulation (viewport, touch, mobile user agent)
 *   iphone-14                   WebKit with iPhone 14 emulation
 *
 * The two mobile profiles are EMULATION in desktop browsers, not real phones: they do not exercise the real
 * Safari on iOS or Chrome on Android, real touch hardware, or real network and memory limits.
 * One store is booted once for the whole run (see tests/global-setup.ts); projects run one after another.
 */
export default defineConfig({
	...base,
	reporter: [
		['list'],
		['html', { open: 'never', outputFolder: 'playwright-report-cross-browser' }],
		['./reporters/zero-assertions.ts'],
	],
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
		{ name: 'pixel-7', use: { ...devices['Pixel 7'] } },
		{ name: 'iphone-14', use: { ...devices['iPhone 14'] } },
	],
});
