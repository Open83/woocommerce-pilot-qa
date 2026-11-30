<?php
/**
 * Plugin Name: Pilot test environment
 * Description: Test-only tweaks so the store behaves deterministically inside WordPress Playground.
 *
 * 1. No WP-Cron / Action Scheduler loopback requests. Playground runs PHP in a few
 *    worker threads; every page view otherwise spawns extra background requests that
 *    compete with the browser for those workers (measured: checkout 130s -> see docs).
 * 2. No outbound marketing / tracking calls.
 * Order creation, stock reduction and totals are synchronous and unaffected.
 */
if ( ! defined( 'DISABLE_WP_CRON' ) ) {
	define( 'DISABLE_WP_CRON', true );
}
add_filter( 'action_scheduler_allow_async_request_runner', '__return_false' );
add_filter( 'woocommerce_allow_marketplace_suggestions', '__return_false' );
