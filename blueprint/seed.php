<?php
/**
 * Seed data for the WooCommerce pilot store.
 * Runs once inside the Playground blueprint, after WooCommerce is installed.
 * Everything here is deterministic: same input, same store.
 */
require '/wordpress/wp-load.php';

// ---- Make sure WooCommerce has finished its own install routine -----------
if ( ! class_exists( 'WC_Install' ) ) {
	throw new Exception( 'WooCommerce is not active' );
}
WC_Install::install();

// ---- Store settings (setup wizard is bypassed, see "onboarding" below) ----
update_option( 'blogname', 'Pilot Test Store' );
update_option( 'permalink_structure', '/%postname%/' );
update_option( 'woocommerce_store_address', '1 Test Street' );
update_option( 'woocommerce_store_city', 'Testville' );
update_option( 'woocommerce_store_postcode', '90001' );
update_option( 'woocommerce_default_country', 'US:CA' );
update_option( 'woocommerce_currency', 'USD' );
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
			array( 'title' => 'Flat rate', 'tax_status' => 'none', 'cost' => '5.00' )
		);
	}
}

// ---- Products --------------------------------------------------------------
function pilot_product( $name, $sku, $regular, $stock, $sale = '' ) {
	$p = new WC_Product_Simple();
	$p->set_name( $name );
	$p->set_sku( $sku );
	$p->set_status( 'publish' );
	$p->set_catalog_visibility( 'visible' );
	$p->set_regular_price( $regular );
	if ( '' !== $sale ) {
		$p->set_sale_price( $sale );
	}
	$p->set_manage_stock( true );
	$p->set_stock_quantity( $stock );
	$p->set_stock_status( $stock > 0 ? 'instock' : 'outofstock' );
	$p->set_backorders( 'no' );
	$p->set_short_description( "$name (test product)" );
	return $p->save();
}

pilot_product( 'Classic Cotton T-Shirt', 'TSHIRT-001', '20.00', 50 );
pilot_product( 'Ceramic Coffee Mug', 'MUG-001', '12.50', 50, '9.99' );      // on sale
pilot_product( 'Canvas Tote Bag', 'TOTE-001', '15.00', 0 );                // out of stock
pilot_product( 'Steel Water Bottle', 'BOTTLE-001', '18.00', 5 );           // low stock
pilot_product( 'Spiral Notebook', 'NOTEBOOK-001', '7.50', 50 );

// ---- Coupons ---------------------------------------------------------------
$c = new WC_Coupon();
$c->set_code( 'SAVE10' );
$c->set_discount_type( 'percent' );
$c->set_amount( '10' );
$c->save();

$c = new WC_Coupon();
$c->set_code( 'EXPIRED10' );
$c->set_discount_type( 'percent' );
$c->set_amount( '10' );
$c->set_date_expires( strtotime( '2020-01-01' ) );
$c->save();

// ---- Customer account ------------------------------------------------------
$customer = new WC_Customer();
$customer->set_username( 'testcustomer' );
$customer->set_email( 'customer@example.test' );
$customer->set_password( 'Customer-Pass-123!' );
$customer->set_first_name( 'Casey' );
$customer->set_last_name( 'Customer' );
foreach ( array( 'billing', 'shipping' ) as $type ) {
	$customer->{"set_{$type}_first_name"}( 'Casey' );
	$customer->{"set_{$type}_last_name"}( 'Customer' );
	$customer->{"set_{$type}_address_1"}( '1 Test Street' );
	$customer->{"set_{$type}_city"}( 'Testville' );
	$customer->{"set_{$type}_state"}( 'CA' );
	$customer->{"set_{$type}_postcode"}( '90001' );
	$customer->{"set_{$type}_country"}( 'US' );
}
$customer->set_billing_email( 'customer@example.test' );
$customer->set_billing_phone( '5555550100' );
$customer->save();

flush_rewrite_rules();
echo "SEED_OK\n";
