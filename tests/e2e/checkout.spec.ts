import { test, expect } from '../fixtures';
import { CUSTOMER, GUEST } from '../../blueprint';
import { CheckoutPage } from '../pages/checkout.page';
import { loginAsCustomer } from '../support/auth';
import { addToCartFromProductPage, emptyCart, orderIdFromUrl } from '../support/storefront';

test.describe('Checkout', () => {
	test('CHK-01 an empty checkout form is refused, field by field, and no order is created', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await addToCartFromProductPage(page, 'tshirt');
		const checkout = new CheckoutPage(page);
		await checkout.goto();
		const ordersBefore = await wc.orderCount();

		await checkout.placeOrder();

		await expect(page.getByText('Please enter a valid email address')).toBeVisible();
		await expect(page.getByText('Please enter a valid first name')).toBeVisible();
		await expect(page.getByText('Please enter a valid last name')).toBeVisible();
		await expect(page.getByText('Please enter a valid address')).toBeVisible();
		await expect(page.getByText('Please enter a valid city')).toBeVisible();
		await expect(page.getByText('Please enter a valid pin code')).toBeVisible();
		await expect(page).toHaveURL(/\/checkout\/$/);
		// Read back: still the same number of orders in the store.
		expect(await wc.orderCount()).toBe(ordersBefore);
	});

	test('CHK-02 a guest can buy with Cash on Delivery and the order is stored correctly', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await addToCartFromProductPage(page, 'tshirt');
		const checkout = new CheckoutPage(page);
		await checkout.goto();

		await checkout.fillGuestDetails(GUEST);
		await checkout.placeOrder();

		await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
		await expect(page.getByRole('row', { name: /^Total:/ })).toContainText('₹898.00'); // 799 + 99
		// Read the order back through the REST API.
		const order = await wc.getOrder(orderIdFromUrl(page));
		expect(order.status).toBe('processing');
		expect(order.total).toBe('898.00');
		expect(order.payment_method).toBe('cod');
		expect(order.customer_id).toBe(0); // guest
		expect(order.billing.email).toBe(GUEST.email);
		expect(order.line_items.map((l) => [l.sku, l.quantity])).toEqual([['TSHIRT-001', 1]]);
	});

	test('CHK-03 a logged-in customer checks out with their saved details and owns the order', async ({ page, wc }) => {
		await wc.resetProducts(['tshirt']);
		await loginAsCustomer(page);
		await emptyCart(page); // a customer's cart is saved on their account
		await addToCartFromProductPage(page, 'tshirt');
		const checkout = new CheckoutPage(page);
		await checkout.goto();

		// Saved details are pre-filled.
		await expect(page.getByRole('textbox', { name: 'Email address' })).toHaveValue(CUSTOMER.email);
		// The address card renders name, street and city in separate elements, so check each part.
		const shipping = page.getByRole('group', { name: 'Shipping address' });
		for (const part of [`${CUSTOMER.firstName} ${CUSTOMER.lastName}`, CUSTOMER.address1, CUSTOMER.city, CUSTOMER.postcode, CUSTOMER.stateName]) {
			await expect(shipping).toContainText(part);
		}

		await checkout.placeOrder();

		await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
		await expect(page.getByRole('row', { name: /^Total:/ })).toContainText('₹898.00');
		const order = await wc.getOrder(orderIdFromUrl(page));
		expect(order.customer_id).toBe(await wc.customerId());
		expect(order.status).toBe('processing');
		expect(order.total).toBe('898.00');
	});

	test('STK-03 stock goes down by the quantity bought', async ({ page, wc }) => {
		await wc.resetProducts(['bottle'], { bottle: 5 });
		expect((await wc.getProduct('bottle')).stock_quantity).toBe(5); // starting point
		await addToCartFromProductPage(page, 'bottle', 2);
		const checkout = new CheckoutPage(page);
		await checkout.goto();

		await checkout.fillGuestDetails(GUEST);
		await checkout.placeOrder();

		await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
		await expect(page.getByRole('row', { name: /^Total:/ })).toContainText('₹1,897.00'); // 2 x 899 + 99
		// Read the stock back through the REST API.
		const bottle = await wc.getProduct('bottle');
		expect(bottle.stock_quantity).toBe(3);
		expect(bottle.stock_status).toBe('instock');
		const order = await wc.getOrder(orderIdFromUrl(page));
		expect(order.line_items.map((l) => [l.sku, l.quantity])).toEqual([['BOTTLE-001', 2]]);
	});
});
