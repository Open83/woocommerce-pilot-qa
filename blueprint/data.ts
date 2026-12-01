/**
 * Single source of truth for the store's test data.
 * seed.php receives this as JSON (see index.ts), and the tests import the same
 * object, so an expected price in a test can never drift away from the seeded price.
 * All amounts are whole INR; tax is switched off.
 */

export const CURRENCY = { code: 'INR', symbol: '₹' } as const;

export const SHIPPING = { methodTitle: 'Flat rate', cost: 99 } as const;

export interface SeedProduct {
	name: string;
	sku: string;
	regular: number;
	sale?: number;
	/** Initial stock quantity. 0 = out of stock. */
	stock: number;
}

export const PRODUCTS = {
	tshirt: { name: 'Classic Cotton T-Shirt', sku: 'TSHIRT-001', regular: 799, stock: 50 },
	mug: { name: 'Ceramic Coffee Mug', sku: 'MUG-001', regular: 650, sale: 499, stock: 50 },
	tote: { name: 'Canvas Tote Bag', sku: 'TOTE-001', regular: 399, stock: 0 },
	bottle: { name: 'Steel Water Bottle', sku: 'BOTTLE-001', regular: 899, stock: 5 },
	notebook: { name: 'Spiral Notebook', sku: 'NOTEBOOK-001', regular: 199, stock: 50 },
} as const satisfies Record<string, SeedProduct>;

export type ProductKey = keyof typeof PRODUCTS;

export const COUPONS = {
	valid: { code: 'SAVE10', percent: 10 },
	expired: { code: 'EXPIRED10', percent: 10, expires: '2020-01-01' },
} as const;

// Credentials below are defaults for a disposable local Playground store. They are not secrets and protect nothing.
export const ADMIN = { user: 'admin', password: 'password' } as const; // Playground default

/** Test customer created by the seed. The password is a fixture for the throwaway store, not a secret. */
export const CUSTOMER = {
	user: 'testcustomer',
	email: 'customer@example.test',
	password: 'Customer-Pass-123!',
	firstName: 'Casey',
	lastName: 'Customer',
	address1: '12 Marine Drive',
	city: 'Mumbai',
	state: 'MH',
	stateName: 'Maharashtra',
	postcode: '400001',
	country: 'IN',
	phone: '9876543210',
} as const;

/** A valid address for guest checkouts. */
export const GUEST = {
	email: 'guest@example.test',
	firstName: 'Gina',
	lastName: 'Guest',
	address1: '4 Residency Road',
	city: 'Bengaluru',
	stateName: 'Karnataka',
	postcode: '560025',
	phone: '9123456780',
} as const;

/** What the seed script needs. Passed to PHP as JSON. */
export const SEED_PAYLOAD = {
	currency: CURRENCY.code,
	shipping: SHIPPING,
	products: Object.values(PRODUCTS),
	coupons: COUPONS,
	customer: CUSTOMER,
};
