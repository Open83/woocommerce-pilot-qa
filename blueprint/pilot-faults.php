<?php
/**
 * Plugin Name: Pilot fault injection (test-only)
 * Description: Deliberately breaks store behaviour so we can show that the tests notice.
 *
 * This file is only written into the store when PILOT_FAULT=<name>[,<name>] is set while the
 * store boots (see blueprint/index.ts). With PILOT_FAULT unset it does not exist in the store
 * at all. CI never sets it, and the blueprint refuses to build if CI and PILOT_FAULT are both set.
 * The tests are not changed by any fault: they see only the store's changed behaviour.
 * Results: docs/PROOF-OF-FAILURE.md.
 */
$pilot_faults = array_filter( array_map( 'trim', explode( ',', '__PILOT_FAULT__' ) ) );

/*
 * sale-price-wrong: the product page shows the sale price ₹100 higher than it really is.
 * The shop grid and the cart still use the real price. Expected to be caught by: PRC-01.
 */
if ( in_array( 'sale-price-wrong', $pilot_faults, true ) ) {
	add_filter(
		'woocommerce_get_price_html',
		function ( $html, $product ) {
			if ( is_product() && (int) get_queried_object_id() === $product->get_id() && $product->is_on_sale() ) {
				return wc_format_sale_price( wc_price( $product->get_regular_price() ), wc_price( (float) $product->get_sale_price() + 100 ) );
			}
			return $html;
		},
		20,
		2
	);
}

/*
 * coupon-half-discount: percentage coupons take half of what they should (SAVE10 gives 5%).
 * Expected to be caught by: CPN-01, TOT-01. Not expected to affect CPN-02 or CPN-03,
 * which are about coupons being refused.
 */
if ( in_array( 'coupon-half-discount', $pilot_faults, true ) ) {
	add_filter(
		'woocommerce_coupon_get_amount',
		function ( $amount, $coupon ) {
			return $coupon->is_type( 'percent' ) ? (string) ( (float) $amount / 2 ) : $amount;
		},
		10,
		2
	);
}

/*
 * stock-not-reduced: placing an order no longer takes the items out of stock.
 * Expected to be caught by: STK-03.
 */
if ( in_array( 'stock-not-reduced', $pilot_faults, true ) ) {
	add_filter( 'woocommerce_can_reduce_order_stock', '__return_false' );
}
