import { type APIRequestContext, type APIResponse, type APIRequest } from '@playwright/test';
import { ADMIN, COUPONS, CUSTOMER, PRODUCTS, SHIPPING, type ProductKey } from '../../blueprint';

export interface OrderLine {
	product: ProductKey;
	quantity: number;
}

export interface RestOrder {
	id: number;
	number: string;
	status: string;
	total: string;
	discount_total: string;
	shipping_total: string;
	total_tax: string;
	customer_id: number;
	payment_method: string;
	billing: { email: string; first_name: string };
	line_items: { name: string; sku: string; quantity: number; total: string; subtotal: string }[];
	coupon_lines: { code: string; discount: string }[];
}

/**
 * Read/write access to the store through the WooCommerce REST API, used for:
 *  - resetting the data a test depends on (stock, prices, coupons), and
 *  - reading results back by a route that is independent of the page under test.
 *
 * Authentication is the admin session cookie plus a REST nonce, so no API keys
 * are created or stored. Any non-2xx response throws: nothing here swallows errors.
 */
export class WooRest {
	private productIds = new Map<ProductKey, number>();

	private constructor(
		private readonly ctx: APIRequestContext,
		private readonly nonce: string,
	) {}

	static async connect(apiRequest: APIRequest, baseURL: string): Promise<WooRest> {
		const ctx = await apiRequest.newContext({ baseURL });
		await ctx.get('/wp-login.php'); // sets the test cookie that WordPress login requires
		const login = await ctx.post('/wp-login.php', {
			form: { log: ADMIN.user, pwd: ADMIN.password, 'wp-submit': 'Log In', redirect_to: '/wp-admin/' },
			maxRedirects: 0,
		});
		if (login.status() !== 302) throw new Error(`Admin login for REST access failed: HTTP ${login.status()}`);
		const nonceResponse = await ctx.get('/wp-admin/admin-ajax.php?action=rest-nonce');
		const nonce = (await nonceResponse.text()).trim();
		if (!/^[a-f0-9]{10}$/.test(nonce)) throw new Error(`Could not obtain a REST nonce (got "${nonce.slice(0, 40)}")`);
		return new WooRest(ctx, nonce);
	}

	async dispose() {
		await this.ctx.dispose();
	}

	private async check(res: APIResponse, what: string): Promise<APIResponse> {
		if (!res.ok()) throw new Error(`${what} failed: HTTP ${res.status()} ${(await res.text()).slice(0, 300)}`);
		return res;
	}

	private headers() {
		return { 'X-WP-Nonce': this.nonce };
	}

	async get<T = any>(path: string): Promise<T> {
		const res = await this.check(await this.ctx.get(`/wp-json/wc/v3${path}`, { headers: this.headers() }), `GET ${path}`);
		return res.json();
	}

	async post<T = any>(path: string, data: object): Promise<T> {
		const res = await this.check(
			await this.ctx.post(`/wp-json/wc/v3${path}`, { headers: this.headers(), data }),
			`POST ${path}`,
		);
		return res.json();
	}

	async put<T = any>(path: string, data: object): Promise<T> {
		const res = await this.check(
			await this.ctx.put(`/wp-json/wc/v3${path}`, { headers: this.headers(), data }),
			`PUT ${path}`,
		);
		return res.json();
	}

	// ---- products ------------------------------------------------------------

	async productId(key: ProductKey): Promise<number> {
		if (this.productIds.size === 0) {
			// One request for the whole catalogue instead of one per product.
			const all = await this.get<{ id: number; sku: string }[]>('/products?per_page=100');
			for (const k of Object.keys(PRODUCTS) as ProductKey[]) {
				const matches = all.filter((p) => p.sku === PRODUCTS[k].sku);
				if (matches.length !== 1) throw new Error(`Expected exactly one product with SKU ${PRODUCTS[k].sku}, found ${matches.length}`);
				this.productIds.set(k, matches[0].id);
			}
		}
		return this.productIds.get(key)!;
	}

	/**
	 * Puts products back to their seeded price and stock, in ONE request.
	 * `stock` can override the seeded quantity for individual products.
	 */
	async resetProducts(keys: ProductKey[], stock: Partial<Record<ProductKey, number>> = {}): Promise<void> {
		const update = await Promise.all(
			keys.map(async (key) => {
				const p: { regular: number; sale?: number; stock: number } = PRODUCTS[key];
				const qty = stock[key] ?? p.stock;
				return {
					id: await this.productId(key),
					regular_price: String(p.regular),
					sale_price: p.sale === undefined ? '' : String(p.sale),
					manage_stock: true,
					stock_quantity: qty,
					stock_status: qty > 0 ? 'instock' : 'outofstock',
					backorders: 'no',
					status: 'publish',
				};
			}),
		);
		await this.post('/products/batch', { update });
	}

	async getProduct(key: ProductKey) {
		return this.get<{
			id: number;
			stock_quantity: number | null;
			stock_status: string;
			price: string;
			regular_price: string;
			sale_price: string;
			on_sale: boolean;
		}>(`/products/${await this.productId(key)}`);
	}

	// ---- coupons -------------------------------------------------------------

	/** Makes sure the valid and the expired coupon exist exactly as seeded. */
	async resetCoupons(): Promise<void> {
		for (const c of Object.values(COUPONS)) {
			const existing = await this.get<any[]>(`/coupons?code=${encodeURIComponent(c.code)}`);
			const body = {
				code: c.code,
				discount_type: 'percent',
				amount: String(c.percent),
				date_expires: 'expires' in c ? `${c.expires}T00:00:00` : null,
				// Every setting that could change whether or how much a coupon discounts:
				usage_limit: null,
				usage_limit_per_user: null,
				limit_usage_to_x_items: null,
				minimum_amount: '',
				maximum_amount: '',
				individual_use: false,
				free_shipping: false,
				exclude_sale_items: false,
				product_ids: [],
				excluded_product_ids: [],
				product_categories: [],
				excluded_product_categories: [],
				email_restrictions: [],
			};
			if (existing.length === 0) await this.post('/coupons', body);
			else await this.put(`/coupons/${existing[0].id}`, body);
		}
	}

	// ---- customers and orders -----------------------------------------------

	async customerId(): Promise<number> {
		const found = await this.get<any[]>(`/customers?email=${encodeURIComponent(CUSTOMER.email)}`);
		if (found.length !== 1) throw new Error(`Expected one customer with email ${CUSTOMER.email}, found ${found.length}`);
		return found[0].id;
	}

	async orderCount(): Promise<number> {
		const res = await this.check(
			await this.ctx.get('/wp-json/wc/v3/orders?per_page=1&status=any', { headers: this.headers() }),
			'GET /orders',
		);
		return Number(res.headers()['x-wp-total']);
	}

	async getOrder(id: number): Promise<RestOrder> {
		return this.get<RestOrder>(`/orders/${id}`);
	}

	/** Creates a processing Cash on Delivery order for the seeded customer. Used as test setup, not as the thing under test. */
	async createCustomerOrder(lines: OrderLine[]) {
		const address = {
			first_name: CUSTOMER.firstName,
			last_name: CUSTOMER.lastName,
			address_1: CUSTOMER.address1,
			city: CUSTOMER.city,
			state: CUSTOMER.state,
			postcode: CUSTOMER.postcode,
			country: CUSTOMER.country,
		};
		return this.post<RestOrder>('/orders', {
			customer_id: await this.customerId(),
			status: 'processing',
			payment_method: 'cod',
			payment_method_title: 'Cash on delivery',
			billing: { ...address, email: CUSTOMER.email, phone: CUSTOMER.phone },
			shipping: address,
			line_items: await Promise.all(
				lines.map(async (l) => ({ product_id: await this.productId(l.product), quantity: l.quantity })),
			),
			shipping_lines: [
				{ method_id: 'flat_rate', method_title: SHIPPING.methodTitle, total: SHIPPING.cost.toFixed(2) },
			],
		});
	}
}
