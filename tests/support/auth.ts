import { type Page, expect } from '@playwright/test';
import { ADMIN, CUSTOMER } from '../../blueprint';

/** Logs the seeded customer in through the My Account login form. */
export async function loginAsCustomer(page: Page): Promise<void> {
	await page.goto('/my-account/');
	await page.getByRole('textbox', { name: 'Username or email address Required' }).fill(CUSTOMER.user);
	await page.getByRole('textbox', { name: 'Password Required' }).fill(CUSTOMER.password);
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page.getByRole('navigation', { name: 'Account pages' })).toBeVisible();
}

/** Logs the administrator in through wp-login.php and waits for the dashboard. */
export async function loginAsAdmin(page: Page): Promise<void> {
	await page.goto('/wp-login.php');
	await page.getByLabel('Username or Email Address').fill(ADMIN.user);
	await page.getByLabel('Password', { exact: true }).fill(ADMIN.password);
	await page.getByRole('button', { name: 'Log In' }).click();
	await expect(page).toHaveURL(/\/wp-admin\//);
}
