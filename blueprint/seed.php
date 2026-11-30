<?php
/**
 * Seed data for the WooCommerce pilot store.
 * Runs once inside the Playground blueprint, after WooCommerce is installed.
 * Everything here is deterministic: same input, same store.
 */
require '/wordpress/wp-load.php';

// Test data comes from blueprint/data.ts (injected by blueprint/index.ts).
$pilot = json_decode( base64_decode( '__PILOT_PAYLOAD_B64__' ), true );

// ---- Make sure WooCommerce has finished its own install routine -----------
if ( ! class_exists( 'WC_Install' ) ) {
	throw new Exception( 'WooCommerce is not active' );
}
WC_Install::install();

// ---- Store settings (setup wizard is bypassed, see "onboarding" below) ----
update_option( 'blogname', 'Pilot Test Store' );
update_option( 'permalink_structure', '/%postname%/' );
update_option( 'woocommerce_store_address', '1 Test Street' );
update_option( 'woocommerce_store_city', 'Mumbai' );
update_option( 'woocommerce_store_postcode', '400001' );
update_option( 'woocommerce_default_country', 'IN:MH' );
update_option( 'woocommerce_currency', $pilot['currency'] );
update_option( 'woocommerce_calc_taxes', 'no' );          // no tax: keeps totals auditable
update_option( 'woocommerce_enable_coupons', 'yes' );
update_option( 'woocommerce_enable_guest_checkout', 'yes' );
update_option( 'woocommerce_manage_stock', 'yes' );
update_option( 'woocommerce_hide_out_of_stock_items', 'no' );
update_option( 'woocommerce_allow_tracking', 'no' );
update_option( 'woocommerce_show_marketplace_suggestions', 'no' );
update_option( 'woocommerce_coming_soon', 'no' );
update_option( 'woocommerce_store_pages_only', 'no' );

// ---- Skip the onboarding wizard / task list --------------------------------
update_option( 'woocommerce_onboarding_profile', array( 'completed' => true, 'skipped' => true ) );
update_option( 'woocommerce_task_list_hidden', 'yes' );
update_option( 'woocommerce_task_list_complete', 'yes' );
update_option( 'woocommerce_extended_task_list_hidden', 'yes' );
update_option( 'woocommerce_admin_customize_store_completed', 'yes' );

// ---- Payment: Cash on delivery only (offline, no external gateway) ---------
update_option( 'woocommerce_cod_settings', array(
	'enabled'            => 'yes',
	'title'              => 'Cash on delivery',
	'description'        => 'Pay with cash upon delivery.',
	'instructions'       => 'Pay with cash upon delivery.',
	'enable_for_methods' => array(),
	'enable_for_virtual' => 'yes',
) );

// ---- Shipping: one flat-rate method for every destination ------------------
// Zone 0 = "Locations not covered by your other zones".
$zone = new WC_Shipping_Zone( 0 );
$zone->add_shipping_method( 'flat_rate' );
foreach ( $zone->get_shipping_methods() as $method ) {
	if ( 'flat_rate' === $method->id ) {
		update_option(
			$method->get_instance_option_key(),
			array( 'title' => $pilot['shipping']['methodTitle'], 'tax_status' => 'none', 'cost' => (string) $pilot['shipping']['cost'] )
		);
	}
}

// ---- Products --------------------------------------------------------------
foreach ( $pilot['products'] as $row ) {
	$p = new WC_Product_Simple();
	$p->set_name( $row['name'] );
	$p->set_sku( $row['sku'] );
	$p->set_status( 'publish' );
	$p->set_catalog_visibility( 'visible' );
	$p->set_regular_price( (string) $row['regular'] );
	if ( isset( $row['sale'] ) ) {
		$p->set_sale_price( (string) $row['sale'] );
	}
	$p->set_manage_stock( true );
	$p->set_stock_quantity( $row['stock'] );
	$p->set_stock_status( $row['stock'] > 0 ? 'instock' : 'outofstock' );
	$p->set_backorders( 'no' );
	$p->set_short_description( $row['name'] . ' (test product)' );
	$p->save();
}

// ---- Coupons ---------------------------------------------------------------
foreach ( $pilot['coupons'] as $row ) {
	$c = new WC_Coupon();
	$c->set_code( $row['code'] );
	$c->set_discount_type( 'percent' );
	$c->set_amount( (string) $row['percent'] );
	if ( isset( $row['expires'] ) ) {
		$c->set_date_expires( strtotime( $row['expires'] ) );
	}
	$c->save();
}

// ---- Customer account ------------------------------------------------------
$k        = $pilot['customer'];
$customer = new WC_Customer();
$customer->set_username( $k['user'] );
$customer->set_email( $k['email'] );
$customer->set_password( $k['password'] );
$customer->set_first_name( $k['firstName'] );
$customer->set_last_name( $k['lastName'] );
foreach ( array( 'billing', 'shipping' ) as $type ) {
	$customer->{"set_{$type}_first_name"}( $k['firstName'] );
	$customer->{"set_{$type}_last_name"}( $k['lastName'] );
	$customer->{"set_{$type}_address_1"}( $k['address1'] );
	$customer->{"set_{$type}_city"}( $k['city'] );
	$customer->{"set_{$type}_state"}( $k['state'] );
	$customer->{"set_{$type}_postcode"}( $k['postcode'] );
	$customer->{"set_{$type}_country"}( $k['country'] );
}
$customer->set_billing_email( $k['email'] );
$customer->set_billing_phone( $k['phone'] );
$customer->save();

flush_rewrite_rules();
echo "SEED_OK\n";
