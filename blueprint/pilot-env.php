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

/*
 * Diagnostics, OFF by default. Start the store with PILOT_DEBUG=1 to log PHP errors and
 * fatals to a file served at /wp-content/uploads/pilot-debug.log (the Playground
 * filesystem is not otherwise reachable from the host).
 */
if ( '__PILOT_DEBUG__' === '1' ) {
	// Playground's own config already defines WP_DEBUG*, so redirect PHP's log instead.
	$pilot_log = '/wordpress/wp-content/uploads/pilot-debug.log';
	ini_set( 'log_errors', '1' );
	ini_set( 'error_log', $pilot_log );
	register_shutdown_function(
		function () use ( $pilot_log ) {
			$e = error_get_last();
			if ( $e && in_array( $e['type'], array( E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_RECOVERABLE_ERROR ), true ) ) {
				file_put_contents(
					$pilot_log,
					sprintf( "[FATAL %s] %s in %s:%d\n", gmdate( 'c' ), $e['message'], $e['file'], $e['line'] ),
					FILE_APPEND
				);
			}
		}
	);
}
