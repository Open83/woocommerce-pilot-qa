import { test, expect } from '../fixtures';
import { loginAsAdmin, loginAsCustomer } from '../support/auth';

// Both scenarios need an existing order to look at. Creating it through the REST API keeps
// them fast; the checkout itself is covered by CHK-02, CHK-03 and TOT-01.

test.describe('After the order', () => {
	test('ACC-01 the order appears in the customer\'s My Account with the right status and total', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		const order = await wc.createCustomerOrder([{ product: 'tshirt', quantity: 1 }]);
		expect(order.total).toBe('898.00'); // 799 + 99: the order we are about to look for

		await loginAsCustomer(page);
		await page.goto('/my-account/orders/');

		// The link's accessible name is "View order number N" on the desktop layout and "View order N" on
		// the mobile layout (found by the cross-browser run on Pixel 7 and iPhone 14), so match both.
		// The order number itself must still match exactly.
		const viewOrder = page.getByRole('link', { name: new RegExp(`^View order (number )?${order.number}$`) });
		const row = page.getByRole('row').filter({ has: viewOrder });
		await expect(row).toContainText('Processing');
		await expect(row).toContainText('₹898.00');

		await row.getByRole('link', { name: new RegExp(`^View order (number )?${order.number}$`) }).click();
		await expect(page.getByRole('heading', { name: `Order #${order.number}`, level: 1 })).toBeVisible();
		await expect(page.getByRole('row', { name: /^Classic Cotton T-Shirt × 1/ })).toContainText('₹799.00');
		await expect(page.getByRole('row', { name: /^Total:/ })).toContainText('₹898.00');
		await expect(page.getByText('is currently')).toContainText('Processing');
	});

	test('ADM-01 the order appears in wp-admin with the right total and status', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		const order = await wc.createCustomerOrder([{ product: 'tshirt', quantity: 1 }]);

		await loginAsAdmin(page);
		await page.goto('/wp-admin/admin.php?page=wc-orders');

		const row = page
			.getByRole('row')
			.filter({ has: page.getByRole('link', { name: `#${order.number} Casey Customer` }) });
		await expect(row).toContainText('Processing');
		await expect(row).toContainText('₹898.00');

		await page.goto(`/wp-admin/admin.php?page=wc-orders&action=edit&id=${order.id}`);
		await expect(page.getByRole('heading', { name: 'Edit order' })).toBeVisible();
		await expect(page.locator('#order_status')).toHaveValue('wc-processing');
		// WordPress admin screens expose few roles, so the line items are checked by their container.
		await expect(page.locator('#woocommerce-order-items')).toContainText('Classic Cotton T-Shirt');
		await expect(page.locator('#woocommerce-order-items')).toContainText('Order Total:');
		await expect(page.locator('#woocommerce-order-items')).toContainText('₹898.00');
	});
});
